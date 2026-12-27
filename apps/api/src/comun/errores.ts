import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { ZodError } from 'zod';

/**
 * Error de negocio con un código estable (para la app) y un mensaje en
 * español listo para mostrar al usuario.
 */
export class ErrorNegocio extends HttpException {
  constructor(
    readonly codigo: string,
    mensaje: string,
    estado: HttpStatus = HttpStatus.CONFLICT,
    readonly detalle?: unknown,
  ) {
    super({ error: codigo, mensaje, ...(detalle === undefined ? {} : { detalle }) }, estado);
  }
}

const MENSAJE_HTTP: Partial<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'Revisa los datos enviados.',
  [HttpStatus.UNAUTHORIZED]: 'Inicia sesión para continuar.',
  [HttpStatus.FORBIDDEN]: 'No tienes permiso para hacer esto.',
  [HttpStatus.NOT_FOUND]: 'No encontramos lo que buscas.',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'El archivo es demasiado grande.',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Hiciste muchas peticiones seguidas. Espera unos minutos.',
};

/** Respuestas de error uniformes: `{ error, mensaje, detalle? }`. */
@Catch()
export class FiltroErrores implements ExceptionFilter {
  private readonly logger = new Logger('Errores');

  catch(excepcion: unknown, host: ArgumentsHost): void {
    const respuesta = host.switchToHttp().getResponse<FastifyReply>();

    if (excepcion instanceof ZodError) {
      respuesta.status(HttpStatus.BAD_REQUEST).send({
        error: 'datos_invalidos',
        mensaje: 'Revisa los datos enviados.',
        detalle: excepcion.issues.map((i) => ({ campo: i.path.join('.'), problema: i.message })),
      });
      return;
    }

    if (excepcion instanceof HttpException) {
      const cuerpo = excepcion.getResponse();
      const estado = excepcion.getStatus();
      if (typeof cuerpo === 'object' && cuerpo !== null && 'error' in cuerpo && 'mensaje' in cuerpo) {
        respuesta.status(estado).send(cuerpo);
      } else {
        // Los mensajes propios de Nest y Fastify vienen en inglés y con detalles técnicos: nunca llegan a la persona.
        const ruta = host.switchToHttp().getRequest<{ url?: string }>()?.url ?? '';
        if (estado === HttpStatus.BAD_REQUEST && /uuid/i.test(excepcion.message)) {
          respuesta.status(HttpStatus.NOT_FOUND).send({
            error: 'no_encontrado',
            mensaje: /\/medicos\//.test(ruta) ? 'No encontramos este perfil.' : 'No encontramos lo que buscas.',
          });
          return;
        }
        respuesta.status(estado).send({ error: 'error_http', mensaje: MENSAJE_HTTP[estado] ?? 'No pudimos completar la operación.' });
      }
      return;
    }

    // Sin `detail` ni parámetros de PostgreSQL, que pueden llevar datos de la persona.
    const peticion = host.switchToHttp().getRequest<{ id?: string }>();
    const e = excepcion instanceof Error ? excepcion : new Error(String(excepcion));
    this.logger.error(
      JSON.stringify({ id: peticion?.id, error: e.name, mensaje: e.message, codigo: codigoPg(excepcion) }),
      e.stack,
    );
    respuesta.status(HttpStatus.INTERNAL_SERVER_ERROR).send({
      error: 'error_interno',
      mensaje: 'Algo salió mal. Inténtalo de nuevo en unos minutos.',
    });
  }
}

/** Código de PostgreSQL de una violación de restricción de exclusión. */
export const PG_EXCLUSION = '23P01';
/** Código de PostgreSQL de una violación de unicidad. */
export const PG_UNICO = '23505';
/** Clave foránea: la fila sigue referenciada (p. ej., un familiar con citas). */
export const PG_RESTRICCION = '23503';

export function codigoPg(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : undefined;
}
