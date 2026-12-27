/** Centro de las ciudades más grandes, para abrir el mapa cerca de donde hay que marcar. No sale nada del teléfono. */
const CIUDADES: Record<string, [lat: number, lng: number]> = {
  caracas: [10.491, -66.879],
  maracaibo: [10.654, -71.64],
  valencia: [10.18, -68.004],
  barquisimeto: [10.067, -69.347],
  maracay: [10.247, -67.596],
  'ciudad guayana': [8.297, -62.711],
  'puerto ordaz': [8.297, -62.711],
  'san felix': [8.37, -62.64],
  barcelona: [10.136, -64.686],
  'puerto la cruz': [10.213, -64.633],
  lecheria: [10.188, -64.694],
  maturin: [9.746, -63.183],
  'ciudad bolivar': [8.122, -63.55],
  cumana: [10.456, -64.167],
  merida: [8.589, -71.145],
  'san cristobal': [7.767, -72.225],
  barinas: [8.622, -70.207],
  cabimas: [10.388, -71.44],
  coro: [11.404, -69.673],
  'punto fijo': [11.693, -70.2],
  'los teques': [10.344, -67.043],
  guarenas: [10.471, -66.614],
  guatire: [10.474, -66.542],
  acarigua: [9.56, -69.202],
  valera: [9.318, -70.604],
  trujillo: [9.366, -70.437],
  porlamar: [10.957, -63.849],
  guanare: [9.042, -69.748],
  'san felipe': [10.34, -68.743],
  'san carlos': [9.661, -68.583],
  'san juan de los morros': [9.911, -67.354],
  calabozo: [8.924, -67.429],
  'puerto cabello': [10.473, -68.012],
  guacara: [10.226, -67.877],
  'la guaira': [10.6, -66.933],
  'el tigre': [8.888, -64.246],
  anaco: [9.43, -64.467],
  carupano: [10.668, -63.258],
  'san fernando de apure': [7.888, -67.472],
  'puerto ayacucho': [5.664, -67.624],
  tucupita: [9.062, -62.051],
};

/** Para comparar nombres sin acentos ni mayúsculas. */
export const simple = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

const ENLACES = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y']);

/** «san juan de los morros» → «San Juan de los Morros». Si ya trae mayúsculas y minúsculas, se respeta. */
export function nombreDeCiudad(escrita: string): string {
  const t = escrita.trim().replace(/\s+/g, ' ');
  if (t !== t.toLowerCase() && t !== t.toUpperCase()) return t;
  return t
    .toLowerCase()
    .split(' ')
    .map((p, i) => (i > 0 && ENLACES.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(' ');
}

/** Dónde está una ciudad escrita a mano, con o sin acentos; `null` si no la conocemos. */
export function puntoDeCiudad(nombre: string | null | undefined): { lat: number; lng: number } | null {
  const c = CIUDADES[simple(nombre ?? '')];
  return c ? { lat: c[0], lng: c[1] } : null;
}

/** El recuadro de Venezuela que acepta la API. */
export const enVenezuela = (p: { lat: number; lng: number }) => p.lat >= 0 && p.lat <= 13.5 && p.lng >= -73.5 && p.lng <= -59.5;

/** De una lista de ciudades, la más cercana a un punto. Se calcula en el teléfono: la ubicación no se envía. */
export function ciudadCercana(p: { lat: number; lng: number }, nombres: readonly string[]): string | null {
  let mejor: { nombre: string; d: number } | null = null;
  for (const nombre of nombres) {
    const c = puntoDeCiudad(nombre);
    if (!c) continue;
    const d = (c.lat - p.lat) ** 2 + ((c.lng - p.lng) * Math.cos((p.lat * Math.PI) / 180)) ** 2;
    if (!mejor || d < mejor.d) mejor = { nombre, d };
  }
  return mejor?.nombre ?? null;
}
