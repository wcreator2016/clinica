import type { MedicoListado, Turno } from '@/api/cliente';

/** Quienes tienen una hora libre, primero el que puede antes. */
export function conHoraLibre<T extends Pick<MedicoListado, 'proximaHora' | 'nombre'>>(lista: T[]): T[] {
  return lista
    .filter((m) => m.proximaHora)
    .sort((a, b) => a.proximaHora!.inicio.localeCompare(b.proximaHora!.inicio) || a.nombre.localeCompare(b.nombre));
}

export interface FiltrosPedir {
  hoy: boolean;
  barato: boolean;
}

/** Los resultados con los filtros puestos. «Menor precio» deja al final a quien no publica su tarifa. */
export function filtrarOpciones<T extends Pick<MedicoListado, 'proximaHora' | 'nombre' | 'precioUsd'>>(lista: T[], f: FiltrosPedir, esHoy: (iso: string) => boolean): T[] {
  const libres = conHoraLibre(lista).filter((m) => !f.hoy || esHoy(m.proximaHora!.inicio));
  return f.barato ? libres.sort((a, b) => (a.precioUsd ?? Infinity) - (b.precioUsd ?? Infinity) || 0) : libres;
}

/** Las horas de un día, por partes; las partes vacías no salen. `hora` da la hora (0–23) de cada turno. */
export function porPartes<T extends Pick<Turno, 'inicio'>>(turnos: T[], hora: (iso: string) => number): { parte: 'Mañana' | 'Tarde' | 'Noche'; turnos: T[] }[] {
  const de = (t: T) => (hora(t.inicio) < 12 ? 'Mañana' : hora(t.inicio) < 19 ? 'Tarde' : 'Noche');
  return (['Mañana', 'Tarde', 'Noche'] as const).map((parte) => ({ parte, turnos: turnos.filter((t) => de(t) === parte) })).filter((g) => g.turnos.length > 0);
}
