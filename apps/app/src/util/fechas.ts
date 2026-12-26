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

const diaLargo = new Intl.DateTimeFormat('es-VE', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long' });
const diaCorto = new Intl.DateTimeFormat('es-VE', { timeZone: ZONA, day: 'numeric', month: 'short' });

/** «Hoy», «Ayer» o «Sábado, 12 de diciembre» (separadores de los mensajes). */
export function nombreDia(iso: string): string {
  const dia = claveDia(iso);
  if (dia === claveDia(new Date().toISOString())) return 'Hoy';
  if (dia === claveDia(new Date(Date.now() - 86_400_000).toISOString())) return 'Ayer';
  const t = diaLargo.format(new Date(iso));
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** La hora si es de hoy, «Ayer», o el día corto (lista de conversaciones). */
export function horaLista(iso: string): string {
  const d = nombreDia(iso);
  if (d === 'Hoy') return formatoHora(iso);
  if (d === 'Ayer') return 'Ayer';
  return diaCorto.format(new Date(iso)).replace('.', '');
}

export function distancia(metros: number | null): string | null {
  if (metros === null) return null;
  return metros < 1000 ? `${metros} m` : `${(metros / 1000).toLocaleString('es-VE', { maximumFractionDigits: 1 })} km`;
}

/** Como `cuandoAmigable`, en una frase corta: «Mañana, 9:30 a. m.» o «Vie. 5 dic., 8:00 a. m.». */
export function cuandoCorto(iso: string): string {
  const t = cuandoAmigable(iso).replace('., ', '. ').replace(' · ', ', ');
  return t.charAt(0).toUpperCase() + t.slice(1);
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
