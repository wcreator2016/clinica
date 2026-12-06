import type { TipoProfesional } from '@/componentes/web/para-profesionales';

/**
 * Estructura de los planes de cada área (solo web). Es una propuesta: los nombres, lo que entra en
 * cada plan y los límites se ajustan aquí. Los precios van en `PRECIOS`; mientras un precio sea
 * `null`, la página muestra «Precio por anunciar».
 */

export type IdPlan = 'esencial' | 'profesional' | 'destacado';
export const ORDEN_PLANES: IdPlan[] = ['esencial', 'profesional', 'destacado'];

export const PLANES: Record<IdPlan, { nombre: string; para: string }> = {
  esencial: { nombre: 'Esencial', para: 'Para empezar a aparecer en el directorio y el mapa.' },
  profesional: { nombre: 'Profesional', para: 'Para trabajar cada día con Clinic.' },
  destacado: { nombre: 'Destacado', para: 'Para crecer y que te encuentren primero.' },
};

/** El plan que se recomienda en todas las áreas. */
export const RECOMENDADO: IdPlan = 'profesional';

/** Valor de una fila en cada plan: incluido, no incluido o un límite escrito. */
export type Valor = boolean | string;
/** Una fila de la comparativa, con su valor en Esencial, Profesional y Destacado. */
export type Fila = { texto: string; valores: [Valor, Valor, Valor] };

export const COMPARATIVA: Record<TipoProfesional, Fila[]> = {
  medico: [
    { texto: 'Perfil en el directorio y el mapa', valores: [true, true, true] },
    { texto: 'Consultorios', valores: ['1', 'Hasta 3', 'Sin límite'] },
    { texto: 'Horas automáticas', valores: [true, true, true] },
    { texto: 'Agenda del día y de la semana', valores: [true, true, true] },
    { texto: 'Avisos de cada cita y cada cambio', valores: [true, true, true] },
    { texto: 'Horas flexibles: aceptar, declinar o proponer otra', valores: [false, true, true] },
    { texto: 'Historial clínico privado', valores: [false, true, true] },
    { texto: 'Más visibilidad en las búsquedas', valores: [false, false, true] },
  ],
  clinica: [
    { texto: 'Ficha propia con logo y descripción', valores: [true, true, true] },
    { texto: 'Sedes en el mapa', valores: ['1', 'Hasta 3', 'Sin límite'] },
    { texto: 'Médicos en la ficha', valores: ['Hasta 5', 'Hasta 15', 'Sin límite'] },
    { texto: 'Reservas desde la web y la app', valores: [true, true, true] },
    { texto: 'Cómo llegar con Google Maps o Waze', valores: [true, true, true] },
    { texto: 'Precios en $ y Bs a la tasa del BCV', valores: [true, true, true] },
    { texto: 'Teléfono y WhatsApp en la ficha', valores: [false, true, true] },
    { texto: 'Más visibilidad en las búsquedas', valores: [false, false, true] },
  ],
  farmacia: [
    { texto: 'Ficha en el directorio', valores: [true, true, true] },
    { texto: 'En el mapa, por cercanía', valores: [true, true, true] },
    { texto: 'Horario a la vista: 24 horas o por turnos', valores: [true, true, true] },
    { texto: 'Cómo llegar con Google Maps o Waze', valores: [true, true, true] },
    { texto: 'Sucursales', valores: ['1', 'Hasta 3', 'Sin límite'] },
    { texto: 'Teléfono y WhatsApp en la ficha', valores: [false, true, true] },
    { texto: 'Logo y descripción de tus servicios', valores: [false, true, true] },
    { texto: 'Más visibilidad en las búsquedas', valores: [false, false, true] },
  ],
  laboratorio: [
    { texto: 'Ficha en el directorio', valores: [true, true, true] },
    { texto: 'En el mapa de tu ciudad', valores: [true, true, true] },
    { texto: 'Horario de atención y de toma de muestras', valores: [true, true, true] },
    { texto: 'Cómo llegar con Google Maps o Waze', valores: [true, true, true] },
    { texto: 'Sedes', valores: ['1', 'Hasta 3', 'Sin límite'] },
    { texto: 'Teléfono y WhatsApp en la ficha', valores: [false, true, true] },
    { texto: 'Logo y lista de análisis y pruebas', valores: [false, true, true] },
    { texto: 'Más visibilidad en las búsquedas', valores: [false, false, true] },
  ],
};

/** Precio mensual en dólares de cada plan y área; `null` mientras no esté decidido. */
export const PRECIOS: Record<TipoProfesional, Record<IdPlan, number | null>> = {
  medico: { esencial: null, profesional: null, destacado: null },
  clinica: { esencial: null, profesional: null, destacado: null },
  farmacia: { esencial: null, profesional: null, destacado: null },
  laboratorio: { esencial: null, profesional: null, destacado: null },
};

/**
 * Lo que cada plan añade sobre el anterior, para las tarjetas: el primero lleva todo lo suyo y los
 * demás solo lo que cambia («Todo lo de Esencial, y además…»).
 */
export function novedades(filas: Fila[], plan: number): string[] {
  return filas.flatMap(({ texto, valores }) => {
    const valor = valores[plan];
    if (!valor || (plan > 0 && valor === valores[plan - 1])) return [];
    return typeof valor === 'string' ? [`${texto}: ${valor.toLowerCase()}`] : [texto];
  });
}
