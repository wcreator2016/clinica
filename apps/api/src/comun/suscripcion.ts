import { ZONA_HORARIA } from '../config';

/** Hoy en Caracas, como fecha. */
export const sqlHoyCaracas = (instante = 'now()') => `(${instante} at time zone '${ZONA_HORARIA}')::date`;

/**
 * Condición SQL: el profesional `medicoId` tiene la suscripción vigente el día `dia`, porque la
 * pagó (un pago de suscripción sin anular que cubre ese día) o porque sigue en su prueba gratis.
 */
export const sqlSuscripcionVigente = (medicoId: string, dia: string) => `(
  exists (select 1 from pago pa
           where pa.medico_id = ${medicoId} and pa.concepto = 'suscripcion' and pa.anulado_en is null
             and ${dia} between pa.periodo_desde and pa.periodo_hasta)
  or exists (select 1 from medico mp where mp.usuario_id = ${medicoId} and mp.prueba_hasta >= ${dia}))`;
