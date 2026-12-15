import { Body, Controller, Headers, HttpCode, HttpStatus, Ip, Post } from '@nestjs/common';
import { z } from 'zod';
import { Publica } from '../auth/auth.guard';
import { AuthService } from '../auth/auth.service';
import { ErrorNegocio } from '../comun/errores';
import { LimitePeticiones } from '../comun/limite';
import { BaseDatos } from '../db/db.module';
import { SoporteService } from '../mensajes/soporte.service';

const esquemaContacto = z.object({
  motivo: z.enum(['general', 'profesional', 'problema']).default('general'),
  nombre: z.string().trim().min(2, 'Escribe tu nombre.').max(80),
  correo: z.email('Escribe un correo válido.').trim().max(120),
  mensaje: z.string().trim().min(10, 'Cuéntanos un poco más (al menos 10 caracteres).').max(2000),
  // Campo trampa: invisible para las personas; los robots lo rellenan.
  sitio: z.string().max(200).optional(),
});

const MOTIVO = { general: 'Consulta general', profesional: 'Soy profesional o tengo un negocio', problema: 'Problema con la app' } as const;

/**
 * Mensajes al equipo desde el asistente. Se guardan siempre; si quien escribe tiene sesión, además entran
 * en su conversación con el equipo, para responderle en la Bandeja. Sin sesión, se responden por correo.
 */
@Controller('contacto')
export class ContactoController {
  private readonly limite = new LimitePeticiones(5, 60 * 60_000);

  constructor(
    private readonly base: BaseDatos,
    private readonly auth: AuthService,
    private readonly soporte: SoporteService,
  ) {}

  @Publica()
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async enviar(@Body() cuerpo: unknown, @Ip() ip: string, @Headers('authorization') autorizacion?: string) {
    const datos = esquemaContacto.parse(cuerpo);
    // A un robot se le responde como si todo fuera bien, sin guardar nada.
    if (datos.sitio) return { recibido: true };
    if (!this.limite.permitir(ip)) {
      throw new ErrorNegocio('demasiados_mensajes', 'Ya recibimos varios mensajes tuyos. Te responderemos pronto.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const token = autorizacion?.startsWith('Bearer ') ? autorizacion.slice(7).trim() : '';
    const usuario = token ? await this.auth.usuarioDeToken(token) : null;
    const conSoporte = usuario && usuario.rol !== 'admin';
    await this.base.transaccion(async (c) => {
      await c.query(
        `insert into mensaje_contacto (usuario_id, motivo, nombre, correo, mensaje, atendido_en)
         values ($1, $2, $3, $4, $5, case when $6 then now() end)`,
        [usuario?.id ?? null, datos.motivo, datos.nombre, datos.correo.toLowerCase(), datos.mensaje, conSoporte],
      );
      if (conSoporte) await this.soporte.desdeContacto(c, usuario.id, `${MOTIVO[datos.motivo]}:\n${datos.mensaje}`);
    });
    return { recibido: true, enBandeja: Boolean(conSoporte) };
  }
}
