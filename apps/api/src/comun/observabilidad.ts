import { randomUUID } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';

/**
 * Operación observable del piloto (docs/piloto.md, O1 a O3).
 *
 * - Cada petición lleva un identificador (`x-request-id`): el que mande el cliente si es válido, o uno
 *   nuevo. Se devuelve en la respuesta y aparece en cada línea de registro de esa petición.
 * - Una línea JSON por petición, con la ruta **como patrón** (`/citas/:id`), nunca la URL real: así no
 *   entran en los registros ni búsquedas, ni direcciones, ni identificadores en la consulta. Nunca se
 *   registran cuerpos, cabeceras ni motivos de consulta. Del usuario, solo su id y su rol.
 * - Un pulso en memoria que `/salud` usa para avisar: errores 5xx recientes y cuándo pasó por última
 *   vez la tarea de vencimientos.
 */

const ID_VALIDO = /^[A-Za-z0-9-]{8,64}$/;
const VENTANA_MS = 15 * 60_000;

/** Errores 5xx recientes (marca de tiempo y ruta), para la salud. */
const errores: { t: number; ruta: string }[] = [];
let ultimaPasadaTarea: number | null = null;
/** Si la última pasada de la tarea falló. */
let tareaFallando = false;
const arranque = Date.now();

export function registrarPasadaTarea(ok: boolean): void {
  if (ok) ultimaPasadaTarea = Date.now();
  tareaFallando = !ok;
}

/** Anota un error 5xx de `ruta` («POST /citas»). */
export function anotarError(ruta: string, ahora = Date.now()): void {
  errores.push({ t: ahora, ruta });
  podar(ahora);
}

function podar(ahora: number) {
  while (errores.length && ahora - errores[0].t > VENTANA_MS) errores.shift();
}

/** ¿Se registran las peticiones? Por defecto sí, salvo en las pruebas. `REGISTRO_PETICIONES=0` lo apaga. */
const registrar = () => (process.env.REGISTRO_PETICIONES ?? (process.env.NODE_ENV === 'test' ? '0' : '1')) !== '0';

/** Escribe una línea JSON en la salida estándar (journald la guarda en el servidor). */
export function lineaRegistro(datos: Record<string, unknown>): void {
  if (!registrar()) return;
  process.stdout.write(`${JSON.stringify({ t: new Date().toISOString(), ...datos })}\n`);
}

export const idDePeticion = (cabecera: unknown): string =>
  typeof cabecera === 'string' && ID_VALIDO.test(cabecera) ? cabecera : randomUUID();

const rutaDe = (p: FastifyRequest) => p.routeOptions?.url ?? 'sin_ruta';

export function instalarObservabilidad(fastify: FastifyInstance): void {
  fastify.addHook('onRequest', async (peticion, respuesta) => {
    void respuesta.header('x-request-id', peticion.id);
  });
  fastify.addHook('onResponse', async (peticion, respuesta) => {
    const ruta = rutaDe(peticion);
    if (ruta === '/salud' && respuesta.statusCode < 500) return;
    if (respuesta.statusCode >= 500) anotarError(`${peticion.method} ${ruta}`);
    const usuario = (peticion as FastifyRequest & { usuario?: { id: string; rol: string } | null }).usuario;
    lineaRegistro({
      nivel: respuesta.statusCode >= 500 ? 'error' : 'info',
      id: peticion.id,
      metodo: peticion.method,
      ruta,
      estado: respuesta.statusCode,
      ms: Math.round(respuesta.elapsedTime),
      ...(usuario ? { usuario: usuario.id, rol: usuario.rol } : {}),
    });
  });
}

/** Umbrales de la salud: con más de esto, `/salud` responde 503 y el vigilante externo avisa. */
export const UMBRAL_ERRORES = 5;
const TAREA_DETENIDA_MS = 5 * 60_000;

export interface Pulso {
  estado: 'ok' | 'degradado';
  problemas: string[];
  errores15min: number;
  rutasConErrores: string[];
  tareaVencimientos: { ultimaPasada: string | null; detenida: boolean } | null;
}

/**
 * El pulso de la API. `tareaActiva` dice si esta instancia corre la tarea (en pruebas está parada).
 */
export function pulso(tareaActiva: boolean): Pulso {
  const ahora = Date.now();
  podar(ahora);
  const problemas: string[] = [];
  if (errores.length > UMBRAL_ERRORES) problemas.push('errores_5xx');
  const reservasFallidas = errores.filter((e) => e.ruta.startsWith('POST /citas')).length;
  if (reservasFallidas > 0) problemas.push('reservas_fallidas');
  let tarea: Pulso['tareaVencimientos'] = null;
  if (tareaActiva) {
    const referencia = ultimaPasadaTarea ?? arranque;
    const detenida = tareaFallando || ahora - referencia > TAREA_DETENIDA_MS;
    if (detenida) problemas.push('tarea_vencimientos');
    tarea = { ultimaPasada: ultimaPasadaTarea ? new Date(ultimaPasadaTarea).toISOString() : null, detenida };
  }
  return {
    estado: problemas.length ? 'degradado' : 'ok',
    problemas,
    errores15min: errores.length,
    rutasConErrores: [...new Set(errores.map((e) => e.ruta))].slice(0, 10),
    tareaVencimientos: tarea,
  };
}

/** Solo para las pruebas: vacía el pulso. */
export function reiniciarPulso(): void {
  errores.length = 0;
  ultimaPasadaTarea = null;
  tareaFallando = false;
}
