/** Fechas y horas siempre en hora de Caracas, en formato venezolano. */
const ZONA = 'America/Caracas';

const fechaHora = new Intl.DateTimeFormat('es-VE', {
  timeZone: ZONA,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});
const hora = new Intl.DateTimeFormat('es-VE', { timeZone: ZONA, hour: 'numeric', minute: '2-digit' });
const diaSemana = new Intl.DateTimeFormat('es-VE', { timeZone: ZONA, weekday: 'short' });
const diaMes = new Intl.DateTimeFormat('es-VE', { timeZone: ZONA, day: 'numeric' });
const clave = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA });

export const formatoFechaHora = (iso: string) => fechaHora.format(new Date(iso));
export const formatoHora = (iso: string) => hora.format(new Date(iso));
export const formatoDiaSemana = (iso: string) => diaSemana.format(new Date(iso));
export const formatoDiaMes = (iso: string) => diaMes.format(new Date(iso));
/** AAAA-MM-DD del día en Caracas, para agrupar turnos. */
export const claveDia = (iso: string) => clave.format(new Date(iso));

export function distancia(metros: number | null): string | null {
  if (metros === null) return null;
  return metros < 1000 ? `${metros} m` : `${(metros / 1000).toLocaleString('es-VE', { maximumFractionDigits: 1 })} km`;
}

/** «Hoy · 8:00 a. m.», «Mañana · 9:30 a. m.» o «vie. 5 dic. · 8:00 a. m.», en hora de Caracas. */
export function cuandoAmigable(iso: string, ahora = new Date()): string {
  const dia = claveDia(iso);
  const hoy = clave.format(ahora);
  const manana = clave.format(new Date(ahora.getTime() + 86_400_000));
  const h = formatoHora(iso);
  if (dia === hoy) return `Hoy · ${h}`;
  if (dia === manana) return `Mañana · ${h}`;
  return `${fechaCorta.format(new Date(iso))} · ${h}`;
}
const fechaCorta = new Intl.DateTimeFormat('es-VE', { timeZone: ZONA, weekday: 'short', day: 'numeric', month: 'short' });
