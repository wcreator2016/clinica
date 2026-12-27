import type { Punto } from '@/datos/ubicacion';

export type EstadoHorario = '24h' | 'abierto' | 'cerrado';

const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const ZONA = 'America/Caracas';
const partesDe = new Intl.DateTimeFormat('en-US', { timeZone: ZONA, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const INGLES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const limpio = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/([ap])\.?\s*m\b\.?/g, '$1m')
    .trim();

interface Tramo {
  dias: number[];
  /** Minutos desde la medianoche. */
  desde: number;
  hasta: number;
}

const numeroDia = (t: string) => DIAS.findIndex((d) => t === d || t === `${d}s`);

function leerDias(t: string): number[] | null {
  if (t === 'todos los dias') return [0, 1, 2, 3, 4, 5, 6];
  const rango = /^(\S+) a (\S+)$/.exec(t);
  if (rango) {
    const [a, b] = [numeroDia(rango[1]), numeroDia(rango[2])];
    if (a < 0 || b < 0) return null;
    return Array.from({ length: ((b - a + 7) % 7) + 1 }, (_, i) => (a + i) % 7);
  }
  const lista = t.split(/\s*,\s*|\s+y\s+/).map(numeroDia);
  return lista.some((d) => d < 0) ? null : lista;
}

function minutos(h: string, m: string | undefined, parte: string) {
  const hora = Number(h);
  if (hora < 1 || hora > 12 || Number(m ?? 0) > 59) return null;
  return ((hora % 12) + (parte === 'pm' ? 12 : 0)) * 60 + Number(m ?? 0);
}

/** «Lunes a sábado, 8:00 a. m. a 9:00 p. m.; domingos, 9:00 a. m. a 2:00 p. m.». Si algo no se entiende, null: mejor callar que equivocarse. */
function leerTramos(texto: string): Tramo[] | null {
  const tramos: Tramo[] = [];
  for (const trozo of limpio(texto).split(/\s*;\s*/).filter(Boolean)) {
    const todoElDia = /^(.+?),?\s+24 horas\.?$/.exec(trozo);
    if (todoElDia) {
      const dias = leerDias(todoElDia[1]);
      if (!dias) return null;
      tramos.push({ dias, desde: 0, hasta: 1440 });
      continue;
    }
    const m = /^(.+?),?\s+(?:de\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s+a\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)\.?$/.exec(trozo);
    if (!m) return null;
    const dias = leerDias(m[1]);
    const desde = minutos(m[2], m[3], m[4]);
    const hasta = minutos(m[5], m[6], m[7]);
    if (!dias || desde === null || hasta === null) return null;
    // Cierra pasada la medianoche.
    tramos.push({ dias, desde, hasta: hasta <= desde ? hasta + 1440 : hasta });
  }
  return tramos.length > 0 ? tramos : null;
}

/** Si un lugar está abierto ahora, según el horario que escribió su dueño y la hora de Caracas. */
export function estadoHorario(texto: string | null | undefined, ahora = new Date()): EstadoHorario | null {
  const tramos = texto ? leerTramos(texto) : null;
  if (!tramos) return null;
  if (tramos.every((t) => t.desde === 0 && t.hasta === 1440) && new Set(tramos.flatMap((t) => t.dias)).size === 7) return '24h';
  const p = Object.fromEntries(partesDe.formatToParts(ahora).map((x) => [x.type, x.value]));
  const dia = INGLES.indexOf(p.weekday);
  const minuto = Number(p.hour) * 60 + Number(p.minute);
  const abierto = tramos.some(
    (t) => (t.dias.includes(dia) && minuto >= t.desde && minuto < t.hasta) || (t.dias.includes((dia + 6) % 7) && minuto + 1440 < t.hasta),
  );
  return abierto ? 'abierto' : 'cerrado';
}

/** Metros en línea recta entre dos puntos. */
export function metrosEntre(a: Punto, b: Punto): number {
  const rad = Math.PI / 180;
  const s =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return Math.round(2 * 6_371_000 * Math.asin(Math.sqrt(s)));
}

/** Los más cercanos primero. */
export const porCercania = <T extends Punto>(lista: readonly T[], yo: Punto) => [...lista].sort((a, b) => metrosEntre(yo, a) - metrosEntre(yo, b));
