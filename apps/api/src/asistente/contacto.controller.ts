import { Body, Controller, Headers, HttpCode, HttpStatus, Ip, Post } from '@nestjs/common';
import { z } from 'zod';
import { Publica } from '../auth/auth.guard';
import { AuthService } from '../auth/auth.service';
import { ErrorNegocio } from '../comun/errores';
import { LimitePeticiones } from '../comun/limite';
import { BaseDatos } from '../db/db.module';

const esquemaContacto = z.object({
  motivo: z.enum(['general', 'profesional', 'problema']).default('general'),
  nombre: z.string().trim().min(2, 'Escribe tu nombre.').max(80),
  correo: z.email('Escribe un correo válido.').trim().max(120),
  mensaje: z.string().trim().min(10, 'Cuéntanos un poco más (al menos 10 caracteres).').max(2000),
  // Campo trampa: invisible para las personas; los robots lo rellenan.
  sitio: z.string().max(200).optional(),
});

/** Mensajes al equipo desde el asistente. Se guardan para responderlos por correo. */
@Controller('contacto')
export class ContactoController {
  private readonly limite = new LimitePeticiones(5, 60 * 60_000);

  constructor(
    private readonly base: BaseDatos,
    private readonly auth: AuthService,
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
    await this.base.pool.query(
      `insert into mensaje_contacto (usuario_id, motivo, nombre, correo, mensaje) values ($1, $2, $3, $4, $5)`,
      [usuario?.id ?? null, datos.motivo, datos.nombre, datos.correo.toLowerCase(), datos.mensaje],
    );
    return { recibido: true };
  }
}
