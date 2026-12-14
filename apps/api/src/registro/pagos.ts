import { HttpStatus } from '@nestjs/common';
import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import { crearAviso } from '../citas/avisos';
import { ErrorNegocio, PG_EXCLUSION, codigoPg } from '../comun/errores';

/** A quién se le registra un pago de suscripción: un profesional o un negocio. */
export type TitularPago = { columna: 'medico_id' | 'negocio_id'; id: string; linea: string };

const fechaIso = z.iso.date('Escribe una fecha válida.');

export const esquemaPago = z
  .object({
    monto: z.number().positive('El monto debe ser mayor que cero.').max(100_000),
    moneda: z.enum(['USD', 'VES']),
    metodo: z.enum(['pago_movil', 'transferencia', 'zelle', 'efectivo', 'otro']),
    referencia: z.string().trim().max(120).optional(),
    fechaPago: fechaIso,
    periodoDesde: fechaIso,
    periodoHasta: fechaIso,
  })
  .refine((d) => d.periodoHasta >= d.periodoDesde, { message: 'El período termina antes de empezar.', path: ['periodoHasta'] })
  .refine((d) => Date.parse(d.periodoHasta) - Date.parse(d.periodoDesde) <= 400 * 86_400_000, {
    message: 'Un pago cubre como mucho un año.',
    path: ['periodoHasta'],
  });

export const esquemaMotivoAnulacion = z.object({ motivo: z.string().trim().min(5, 'Explica por qué se anula el pago.').max(500) });

/** Último día cubierto por pagos de suscripción sin anular de `columna` = `id` (expresiones SQL). */
export const sqlPagadoHasta = (columna: TitularPago['columna'], id: string) =>
  `(select max(pa.periodo_hasta) from pago pa
     where pa.${columna} = ${id} and pa.concepto = 'suscripcion' and pa.anulado_en is null)`;

/** Pagos de suscripción del titular, también los anulados (con su motivo). */
export async function listarPagos(pool: Pool, columna: TitularPago['columna'], id: string) {
  const { rows } = await pool.query(
    `select pa.id, pa.monto::float8 as monto, pa.moneda, pa.metodo, pa.referencia,
            to_char(pa.fecha_pago, 'YYYY-MM-DD') as "fechaPago",
            to_char(pa.periodo_desde, 'YYYY-MM-DD') as "periodoDesde",
            to_char(pa.periodo_hasta, 'YYYY-MM-DD') as "periodoHasta",
            pa.anulado_en is not null as anulado, pa.motivo_anulacion as "motivoAnulacion",
            r.nombre as "registradoPor", pa.creado_en as "registradoEn"
       from pago pa left join usuario r on r.id = pa.registrado_por
      where pa.${columna} = $1 and pa.concepto = 'suscripcion'
      order by pa.periodo_desde desc, pa.creado_en desc`,
    [id],
  );
  return rows;
}

/**
 * Registra un pago de suscripción hecho por fuera (Pago Móvil, transferencia, Zelle…) dentro de la
 * transacción `c`, que ya comprobó y bloqueó al titular. Avisa al titular.
 */
export async function registrarPagoSuscripcion(c: PoolClient, titular: TitularPago, adminId: string, d: z.infer<typeof esquemaPago>) {
  let pago: { id: string; hasta: string };
  try {
    const r = await c.query<{ id: string; hasta: string }>(
      `insert into pago (${titular.columna}, registrado_por, concepto, monto, moneda, metodo, referencia, fecha_pago, periodo_desde, periodo_hasta)
       values ($1, $2, 'suscripcion', $3, $4, $5, $6, $7, $8, $9)
       returning id, to_char(periodo_hasta, 'DD/MM/YYYY') as hasta`,
      [titular.id, adminId, d.monto, d.moneda, d.metodo, d.referencia || null, d.fechaPago, d.periodoDesde, d.periodoHasta],
    );
    pago = r.rows[0];
  } catch (error) {
    if (codigoPg(error) === PG_EXCLUSION) {
      throw new ErrorNegocio('periodo_solapado', 'Ese período se cruza con otro pago ya registrado. Revisa las fechas.', HttpStatus.CONFLICT);
    }
    throw error;
  }
  await crearAviso(c, {
    usuarioId: titular.id,
    claveEvento: `pago:${pago.id}`,
    tipo: 'suscripcion',
    destino: 'perfil',
    titulo: 'Recibimos tu pago',
    cuerpo: `Tu suscripción a ${titular.linea} está pagada hasta el ${pago.hasta}. ¡Gracias!`,
  });
}
