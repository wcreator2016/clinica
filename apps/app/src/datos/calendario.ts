import { claveDia } from '@/util/fechas';
import type { Tramo } from './horarios';

/** Lo que comparten el calendario del médico en la web y en la app. Sin nada del teléfono, para poder probarlo. */

export const NOMBRE_DIA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
/** Día de la semana (0 = domingo) de una fecha AAAA-MM-DD. */
export const diaSemanaDe = (fecha: string) => new Date(`${fecha}T12:00:00Z`).getUTCDay();
export const sumarDias = (fecha: string, n: number) => new Date(Date.parse(`${fecha}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const PLURAL_DIA = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];

/** «Martes 15 de diciembre». */
export function fechaLarga(fecha: string): string {
  const [, m, d] = fecha.split('-').map(Number);
  return `${NOMBRE_DIA[diaSemanaDe(fecha)]} ${d} de ${MESES[m - 1]}`;
}

/** Lunes de la semana de una fecha. */
export const lunesDe = (fecha: string) => sumarDias(fecha, -((diaSemanaDe(fecha) + 6) % 7));

/** Días que se muestran para un mes: de lunes a domingo, completando las semanas. */
export function diasDelMes(mes: string): string[] {
  const primero = `${mes}-01`;
  const [a, m] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
  const desde = lunesDe(primero);
  const hasta = sumarDias(lunesDe(ultimo), 6);
  const dias: string[] = [];
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) dias.push(d);
  return dias;
}

export const mesDe = (fecha: string) => fecha.slice(0, 7);

export function moverMes(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/** «Diciembre 2026». */
export const nombreMes = (mes: string) => {
  const [a, m] = mes.split('-').map(Number);
  return `${MESES[m - 1][0].toUpperCase()}${MESES[m - 1].slice(1)} ${a}`;
};

export const tramosIguales = (a: Tramo[], b: Tramo[]) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Lo que hay que cambiar para que la semana siguiente a la de `fecha` tenga las mismas horas. Los días que ya son
 * iguales y los que ya pasaron no se tocan. `dia` da las horas de una fecha y si son distintas de las de siempre.
 */
export function copiaDeSemana(fecha: string, hoy: string, dia: (f: string) => { ajustado: boolean; bloques: Tramo[] }): { fecha: string; bloques: Tramo[] }[] {
  const lunes = lunesDe(fecha);
  return Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)).flatMap((origen) => {
    const destino = sumarDias(origen, 7);
    const a = dia(origen);
    const b = dia(destino);
    if (destino < hoy || (!a.ajustado && !b.ajustado) || tramosIguales(a.bloques, b.bloques)) return [];
    return [{ fecha: destino, bloques: a.bloques }];
  });
}

/** AAAA-MM-DD en Caracas de un instante ISO. */
export const fechaDe = claveDia;

/** El bloque que se propone al añadir horas: a continuación del último, o de 8 a 12. */
export function tramoNuevo(bloques: Tramo[], porDefecto: string): Tramo {
  const ultimo = bloques[bloques.length - 1];
  const inicio = ultimo && ultimo.fin < '20:00' ? ultimo.fin : '08:00';
  return {
    medicoConsultorioId: ultimo?.medicoConsultorioId ?? porDefecto,
    inicio,
    fin: `${String(Math.min(23, Number(inicio.slice(0, 2)) + 4)).padStart(2, '0')}:${inicio.slice(3)}`,
    duracionMinutos: ultimo?.duracionMinutos ?? 30,
    tipo: 'automatica',
  };
}
