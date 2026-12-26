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
       returning id),
     correo as (insert into envio_aviso (aviso_id, canal) select id, 'correo' from nuevo where $9::boolean)
     insert into envio_aviso (aviso_id, canal, dispositivo_id)
     select n.id, 'app', d.id from nuevo n join ${TELEFONOS} on d.usuario_id = $1 where $10::boolean`,
    [a.usuarioId, a.claveEvento, a.tipo, a.destino, a.citaId ?? null, a.versionCita ?? null, a.titulo, cuerpo, vaPorCorreo(a.claveEvento), vaAlTelefono(a.claveEvento)],
  );
}

/** Teléfonos con la sesión abierta. Se usa como `join ${TELEFONOS} on …`, con el alias `d`. */
export const TELEFONOS = `(select d0.id, d0.usuario_id, d0.token_push from dispositivo d0 join sesion s0 on s0.id = d0.sesion_id
  where s0.revocada_en is null and s0.expira_en > now()) d`;

/** Todos los avisos llegan al teléfono, menos el acuse de lo que la propia persona acaba de hacer. */
export const vaAlTelefono = (claveEvento: string) => !/^cita:[^:]+:solicitada$/.test(claveEvento);

/**
 * Lo que se lee en la pantalla bloqueada: siempre genérico, sin nombres, especialidades ni lugares (4.4).
 * El detalle se ve al abrir la app.
 */
const TEXTOS: [RegExp, string][] = [
  [/^cita:[^:]+:v\d+:confirmada$/, 'Tu cita está confirmada'],
  [/^cita:[^:]+:v\d+:recordatorio:/, 'Recuerda: tienes una cita pronto'],
  [/^cita:[^:]+:solicitud$/, 'Nueva solicitud de cita'],
  [/^(cita|cambio):/, 'Hay un cambio en una cita'],
  [/^(solicitud|presupuesto):/, 'Hay novedades de un servicio'],
  [/^(invitacion|quitado):/, 'Hay novedades de una sede'],
  [/^(cuenta|negocio|pago):/, 'Hay novedades de tu cuenta'],
  [/^cierre:/, 'Tienes citas de hoy sin cerrar'],
  [/^comunicado:/, 'Aviso del equipo de Sanu'],
];
export function textoTelefono(claveEvento: string): { titulo: string; cuerpo: string } {
  return { titulo: TEXTOS.find(([r]) => r.test(claveEvento))?.[1] ?? 'Tienes un aviso nuevo', cuerpo: 'Toca para verlo en Sanu.' };
}

/** «Mensaje nuevo» para los teléfonos de quien lo recibe. `contraparteId` es la conversación que abre. */
export async function avisarMensaje(c: Pick<PoolClient, 'query'>, usuarioId: string, contraparteId: string): Promise<void> {
  await c.query(
    `insert into envio_mensaje (dispositivo_id, contraparte_id) select d.id, $2 from ${TELEFONOS} where d.usuario_id = $1
     on conflict (dispositivo_id, contraparte_id) where estado = 'pendiente' do nothing`,
    [usuarioId, contraparteId],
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
