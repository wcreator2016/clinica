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

const diaYNumero = new Intl.DateTimeFormat('es-VE', { timeZone: ZONA, weekday: 'long', day: 'numeric' });
const hora24 = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', minute: '2-digit' });

/** La hora del reloj en Caracas, de 0 a 23. */
export const horaCaracas = (iso: string) => Number(hora24.format(new Date(iso)).slice(0, 2));

/** La hora como se dice: { reloj: «8:00», parte: «de la mañana» }. Para la app, que evita «a. m.» y «p. m.». */
export function horaHablada(iso: string): { reloj: string; parte: string } {
  const [h, m] = hora24.format(new Date(iso)).split(':').map(Number);
  const parte = h < 12 ? 'de la mañana' : h === 12 ? 'del mediodía' : h < 19 ? 'de la tarde' : 'de la noche';
  return { reloj: `${h % 12 || 12}:${String(m).padStart(2, '0')}`, parte };
}

/** «Hoy», «Mañana» o «Lunes 28», en hora de Caracas. */
export function diaHablado(iso: string, ahora = new Date()): string {
  const dia = claveDia(iso);
  if (dia === clave.format(ahora)) return 'Hoy';
  if (dia === clave.format(new Date(ahora.getTime() + 86_400_000))) return 'Mañana';
  const t = diaYNumero.format(new Date(iso)).replace(',', '');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** «Hoy», «Mañana» o «Lun 28», en hora de Caracas. */
export function diaBreve(iso: string, ahora = new Date()): string {
  const d = diaHablado(iso, ahora);
  if (d === 'Hoy' || d === 'Mañana') return d;
  const [semana, numero] = d.split(' ');
  return `${semana.slice(0, 3)} ${numero}`;
}

/** «Lun 28 · 9:30 a. m.» */
export const cuandoBreve = (iso: string, ahora = new Date()) => `${diaBreve(iso, ahora)} · ${formatoHora(iso)}`;

/** «Buenos días», «Buenas tardes» o «Buenas noches», según la hora de Caracas. */
export function saludo(ahora = new Date()): string {
  const h = Number(hora24.format(ahora).slice(0, 2));
  return h >= 5 && h < 12 ? 'Buenos días' : h >= 12 && h < 19 ? 'Buenas tardes' : 'Buenas noches';
}
