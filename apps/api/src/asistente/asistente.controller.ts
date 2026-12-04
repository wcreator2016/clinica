import { Body, Controller, Get, HttpCode, HttpStatus, Ip, Logger, Post } from '@nestjs/common';
import { z } from 'zod';
import { Publica } from '../auth/auth.guard';
import { ErrorNegocio } from '../comun/errores';
import { LimitePeticiones } from '../comun/limite';
import { INSTRUCCIONES_ASISTENTE, proveedorConfigurado } from './proveedor-ia';

const esquemaConversacion = z.object({
  conversacion: z
    .array(z.object({ rol: z.enum(['usuario', 'asistente']), texto: z.string().trim().min(1).max(1000) }))
    .min(1)
    .max(20)
    .refine((c) => c[c.length - 1].rol === 'usuario', 'El último mensaje debe ser del usuario.'),
});

const ESPERA_MAXIMA_MS = 20_000;

/** Asistente de la web: hoy guiado en la app; aquí, la parte de IA cuando se configure un proveedor. */
@Controller('asistente')
export class AsistenteController {
  private readonly logger = new Logger('Asistente');
  private readonly limite = new LimitePeticiones(20, 10 * 60_000);

  /** Dice a la web si hay IA o solo el modo guiado. */
  @Publica()
  @Get()
  estado() {
    return { ia: proveedorConfigurado() !== null };
  }

  @Publica()
  @Post('mensaje')
  @HttpCode(HttpStatus.OK)
  async mensaje(@Body() cuerpo: unknown, @Ip() ip: string) {
    const proveedor = proveedorConfigurado();
    if (!proveedor) {
      throw new ErrorNegocio('asistente_sin_ia', 'El asistente funciona por ahora con opciones guiadas.', HttpStatus.SERVICE_UNAVAILABLE);
    }
    const { conversacion } = esquemaConversacion.parse(cuerpo);
    if (!this.limite.permitir(ip)) {
      throw new ErrorNegocio('demasiados_mensajes', 'Has enviado muchos mensajes seguidos. Espera unos minutos.', HttpStatus.TOO_MANY_REQUESTS);
    }
    try {
      const texto = await proveedor.responder(INSTRUCCIONES_ASISTENTE, conversacion, AbortSignal.timeout(ESPERA_MAXIMA_MS));
      return { texto: texto.trim().slice(0, 2000) };
    } catch (error) {
      this.logger.warn(`Fallo del proveedor ${proveedor.nombre}: ${String(error)}`);
      throw new ErrorNegocio('asistente_no_disponible', 'El asistente no pudo responder ahora. Usa las opciones guiadas.', HttpStatus.BAD_GATEWAY);
    }
  }
}
