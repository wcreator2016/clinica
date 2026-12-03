import { createHash } from 'node:crypto';
import { HttpStatus } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { ErrorNegocio } from './errores';

/** Resultado guardado de una operación, para devolverlo igual en un reintento. */
export interface Resultado<T> {
  estadoHttp: number;
  cuerpo: T;
  repetida: boolean;
}

export function huella(datos: unknown): string {
  return createHash('sha256').update(JSON.stringify(datos)).digest('hex');
}

export function validarClave(clave: string | undefined): string {
  if (!clave || !/^[A-Za-z0-9_-]{8,100}$/.test(clave)) {
    throw new ErrorNegocio(
      'falta_clave_idempotencia',
      'Falta la cabecera Idempotency-Key (8 a 100 caracteres: letras, números, guiones).',
      HttpStatus.BAD_REQUEST,
    );
  }
  return clave;
}

/**
 * Reintentos seguros (10.4), dentro de la transacción de la operación:
 * - Reserva la clave al principio. Si otra petición con la misma clave está en
 *   curso, PostgreSQL espera a que termine.
 * - Si la clave ya tiene resultado, lo devuelve sin repetir la operación.
 * - Si llega la misma clave con otros datos, responde con error.
 * - Si la operación falla, la transacción se deshace y la clave queda libre.
 */
export async function conIdempotencia<T>(
  c: PoolClient,
  usuarioId: string,
  clave: string,
  operacion: string,
  datos: unknown,
  ejecutar: () => Promise<{ estadoHttp: number; cuerpo: T }>,
): Promise<Resultado<T>> {
  const huellaPeticion = huella({ operacion, datos });

  // Una clave caducada se puede volver a usar.
  await c.query(`delete from idempotencia where usuario_id = $1 and clave = $2 and expira_en <= now()`, [
    usuarioId,
    clave,
  ]);

  const nueva = await c.query(
    `insert into idempotencia (usuario_id, clave, operacion, huella_peticion, expira_en)
     values ($1, $2, $3, $4, now() + interval '24 hours')
     on conflict (usuario_id, clave) do nothing
     returning id`,
    [usuarioId, clave, operacion, huellaPeticion],
  );

  if (nueva.rowCount === 0) {
    const { rows } = await c.query<{ huella_peticion: string; estado_http: number | null; respuesta: T }>(
      `select huella_peticion, estado_http, respuesta from idempotencia where usuario_id = $1 and clave = $2`,
      [usuarioId, clave],
    );
    const guardada = rows[0];
    if (!guardada || guardada.huella_peticion !== huellaPeticion) {
      throw new ErrorNegocio(
        'clave_idempotencia_reutilizada',
        'Esta clave de reintento ya se usó con otros datos.',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    return { estadoHttp: guardada.estado_http ?? 200, cuerpo: guardada.respuesta, repetida: true };
  }

  const resultado = await ejecutar();
  await c.query(
    `update idempotencia set estado_http = $3, respuesta = $4 where usuario_id = $1 and clave = $2`,
    [usuarioId, clave, resultado.estadoHttp, JSON.stringify(resultado.cuerpo)],
  );
  return { ...resultado, repetida: false };
}
