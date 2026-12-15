import { z } from 'zod';
import { sqlHoyCaracas } from '../comun/suscripcion';

/**
 * Listas del panel del equipo (profesionales y negocios): búsqueda, filtros, orden y páginas.
 * Cada lista aporta su consulta interna con estas columnas además de las suyas:
 * `nombre`, `documento`, `registradoEn`, `pagadoHasta`, `cubiertoHasta`, `ciudades text[]`,
 * `_texto` (lo que se busca por palabras, ya normalizado) y `_digitos` (sus números, para cédulas,
 * RIF y teléfonos escritos con o sin puntos y guiones).
 */

export const ESTADOS_REGISTRO = ['pendiente', 'aprobado', 'rechazado', 'suspendido'] as const;
export type EstadoRegistro = (typeof ESTADOS_REGISTRO)[number];

/** Cómo está la suscripción de un aprobado: excluyentes entre sí. */
export const SITUACIONES = ['vencida', 'vence_pronto', 'prueba', 'pagada'] as const;

/** Días hacia delante en que una suscripción «vence pronto». */
export const DIAS_AVISO = 14;

export const ORDENES = ['reciente', 'antiguo', 'nombre', 'vence'] as const;

export const esquemaListado = z.object({
  estado: z.enum(ESTADOS_REGISTRO).default('pendiente'),
  q: z.string().trim().max(100).optional(),
  ciudad: z.string().trim().min(1).max(80).optional(),
  documento: z.enum(['si', 'no']).optional(),
  suscripcion: z.enum(SITUACIONES).optional(),
  orden: z.enum(ORDENES).optional(),
  pagina: z.coerce.number().int().min(1).max(100_000).default(1),
  porPagina: z.coerce.number().int().min(10).max(100).default(25),
});
export type FiltroListado = z.infer<typeof esquemaListado>;

export const esquemaOpciones = z.object({ estado: z.enum(ESTADOS_REGISTRO).default('pendiente') });

const CON_TILDE = 'áéíóúüñàèìòù';
const SIN_TILDE = 'aeiouunaeiou';

/** Minúsculas y sin tildes, en SQL. */
export const sqlNormalizar = (expr: string) => `translate(lower(${expr}), '${CON_TILDE}', '${SIN_TILDE}')`;

/** Solo los números de unos textos, separados por espacios para no unir dos datos distintos. */
export const sqlDigitos = (...exprs: string[]) => `regexp_replace(concat_ws(' ', ${exprs.join(', ')}), '[^0-9 ]', '', 'g')`;

/**
 * Las palabras de la búsqueda, normalizadas. Una cédula, un RIF o un teléfono («V-12.345.678»,
 * «0414-555 1234») se buscan por sus números.
 */
export function terminosBusqueda(q: string | undefined): string[] {
  if (!q) return [];
  const limpio = q
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[%_\\]/g, ' ');
  // Un número escrito con espacios («0414 555 12 34») es un solo término.
  const numero = limpio.replace(/[\s.\-/()+]/g, '');
  if (/^[vejgp]?\d{4,}$/.test(numero)) return [numero.replace(/\D/g, '')];
  return limpio
    .split(/\s+/)
    .map((t) => {
      const digitos = t.replace(/[.\-/]/g, '');
      return /^[vejgp]?\d{3,}$/.test(digitos) ? digitos.replace(/\D/g, '') : t;
    })
    .filter((t) => t.length > 0)
    .slice(0, 8);
}

/** Añade a cada fila la situación de su suscripción (ver `SITUACIONES`). */
function conSituacion(interna: string) {
  const hoy = sqlHoyCaracas();
  return `select s.*,
            case when s."cubiertoHasta" is null or s."cubiertoHasta"::date < ${hoy} then 'vencida'
                 when s."cubiertoHasta"::date < ${hoy} + ${DIAS_AVISO} then 'vence_pronto'
                 when s."pagadoHasta" is not null and s."pagadoHasta"::date >= ${hoy} then 'pagada'
                 else 'prueba' end as situacion
       from (${interna}) s`;
}

const ORDEN_SQL: Record<(typeof ORDENES)[number], string> = {
  reciente: `t."registradoEn" desc, t.nombre`,
  antiguo: `t."registradoEn" asc, t.nombre`,
  nombre: `t.nombre, t."registradoEn"`,
  vence: `t."cubiertoHasta" nulls first, t.nombre`,
};

/**
 * Arma la consulta final: calcula la situación de la suscripción, filtra, ordena y pagina.
 * `interna` usa los parámetros `params`; los de aquí se numeran a continuación.
 */
export function consultaListado(interna: string, params: unknown[], f: FiltroListado) {
  const valores = [...params];
  const p = (v: unknown) => {
    valores.push(v);
    return `$${valores.length}`;
  };
  const donde: string[] = [];
  const terminos = terminosBusqueda(f.q);
  if (terminos.length > 0) {
    donde.push(
      `not exists (select 1 from unnest(${p(terminos)}::text[]) as b(t)
                    where not (t._texto like '%' || b.t || '%' or (b.t ~ '^[0-9]+$' and t._digitos like '%' || b.t || '%')))`,
    );
  }
  if (f.ciudad) donde.push(`${p(f.ciudad)} = any(t.ciudades)`);
  if (f.documento) donde.push(`t.documento = ${p(f.documento === 'si')}`);
  if (f.suscripcion) donde.push(`t.situacion = ${p(f.suscripcion)}`);
  const orden = f.orden ?? (f.estado === 'pendiente' ? 'antiguo' : 'reciente');
  const sql = `
    select * from (${conSituacion(interna)}) t
     ${donde.length > 0 ? `where ${donde.join(' and ')}` : ''}
     order by ${ORDEN_SQL[orden]}
     limit ${p(f.porPagina)} offset ${p((f.pagina - 1) * f.porPagina)}`;
  const sqlTotal = `
    select count(*)::int as total from (${conSituacion(interna)}) t
     ${donde.length > 0 ? `where ${donde.join(' and ')}` : ''}`;
  return { sql, sqlTotal, valores, valoresTotal: valores.slice(0, valores.length - 2), orden };
}

/** Quita las columnas internas de búsqueda antes de responder. */
export const sinInternas = <T extends Record<string, unknown>>(filas: T[]) =>
  filas.map(({ _texto, _digitos, ...resto }) => {
    void _texto;
    void _digitos;
    return resto;
  });

/** Cuántos hay en cada estado (las pestañas), sin contar los filtros. */
export function totalesPorEstado(filas: { estado: EstadoRegistro; n: number }[]) {
  const totales = Object.fromEntries(ESTADOS_REGISTRO.map((e) => [e, 0])) as Record<EstadoRegistro, number>;
  for (const fila of filas) totales[fila.estado] = fila.n;
  return totales;
}

/** Cuenta, para los aprobados, cuántos hay en cada situación de suscripción. */
export const sqlSituaciones = (interna: string) =>
  `select situacion, count(*)::int as n from (${conSituacion(interna)}) t group by situacion`;
