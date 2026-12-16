import type { PoolClient } from 'pg';
import { ZONA_HORARIA } from '../config';

export interface NuevoAviso {
  usuarioId: string;
  claveEvento: string;
  tipo: 'cita' | 'cuenta_medico' | 'suscripcion' | 'servicio' | 'sede';
  destino: 'cita' | 'perfil' | 'suscripcion' | 'servicio' | 'horarios';
  citaId?: string;
  versionCita?: number;
  titulo: string;
  cuerpo: string;
}

/**
 * Crea un aviso en la bandeja (fuente de verdad, 4.4) dentro de la transacción
 * que lo origina. La clave de evento es única por destinatario: si el mismo
 * hecho se procesa dos veces, no se duplica.
 */
export async function crearAviso(c: PoolClient, a: NuevoAviso): Promise<void> {
  const cuerpo = puntuar(a.cuerpo);
  await c.query(
    `with nuevo as (
       insert into aviso (usuario_id, clave_evento, tipo, destino, cita_id, version_cita, titulo, cuerpo)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       on conflict (usuario_id, clave_evento) do nothing
       returning id)
     insert into envio_aviso (aviso_id, canal) select id, 'correo' from nuevo where $9::boolean`,
    [a.usuarioId, a.claveEvento, a.tipo, a.destino, a.citaId ?? null, a.versionCita ?? null, a.titulo, cuerpo, vaPorCorreo(a.claveEvento)],
  );
}

/**
 * Avisos que además llegan por correo: se crea su envío (`envio_aviso`, canal correo) en la misma
 * transacción y la tarea de correos lo manda después: la cita confirmada, rechazada, cancelada o vencida y el recordatorio del día antes;
 * la solicitud nueva para el médico; y la aprobación, el rechazo o la suspensión de una cuenta.
 * El resto (pasos intermedios, presupuestos, pagos…) se queda solo en la bandeja.
 */
const CON_CORREO = [
  /^cita:[^:]+:v\d+:confirmada$/,
  /^cita:[^:]+:(solicitud|rechazada|cancelada|vencida)$/,
  /^cita:[^:]+:v\d+:recordatorio:24h$/,
  /^(cuenta|negocio):(aprobado|rechazado|suspendido):/,
];
export const vaPorCorreo = (claveEvento: string) => CON_CORREO.some((r) => r.test(claveEvento));

/**
 * Quita la puntuación repetida que sale al juntar piezas: un motivo que ya termina en punto o una hora que
 * termina en «p. m.» seguidos del punto de la frase («hueco..», «3:00 p. m..»), o «?.» y «!.». Respeta los
 * puntos suspensivos («...»).
 */
export function puntuar(texto: string): string {
  return texto.replace(/(?<!\.)\.\.(?!\.)/g, '.').replace(/([!?…])\./g, '$1');
}

const formato = new Intl.DateTimeFormat('es-VE', {
  timeZone: ZONA_HORARIA,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

/** «mar, 24 nov, 10:30 a. m.» en hora de Caracas. */
export function fechaHora(fecha: Date): string {
  return formato.format(fecha);
}
