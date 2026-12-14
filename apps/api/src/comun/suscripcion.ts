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

/** Como `sqlSuscripcionVigente`, para un negocio (Sanu Clínica, Farma o Lab). */
export const sqlNegocioVigente = (negocioId: string, dia: string) => `(
  exists (select 1 from pago pa
           where pa.negocio_id = ${negocioId} and pa.concepto = 'suscripcion' and pa.anulado_en is null
             and ${dia} between pa.periodo_desde and pa.periodo_hasta)
  or exists (select 1 from negocio np where np.usuario_id = ${negocioId} and np.prueba_hasta >= ${dia}))`;

/**
 * Condición SQL: la ficha `id` (de una clínica o un establecimiento) puede salir en el directorio por
 * su negocio. Las fichas sin dueño, cargadas por el equipo, dependen solo de su propio estado; las de
 * un negocio, además, de que esté aprobado y al día con la suscripción.
 */
export const sqlFichaAlDia = (columna: 'clinica_id' | 'establecimiento_id', id: string) =>
  `not exists (select 1 from negocio nv
                where nv.${columna} = ${id}
                  and not (nv.estado = 'aprobado' and ${sqlNegocioVigente('nv.usuario_id', sqlHoyCaracas())}))`;
