import type { MedicoListado, Turno } from '@/api/cliente';

/** Quienes tienen una hora libre, primero el que puede antes. */
export function conHoraLibre<T extends Pick<MedicoListado, 'proximaHora' | 'nombre'>>(lista: T[]): T[] {
  return lista
    .filter((m) => m.proximaHora)
    .sort((a, b) => a.proximaHora!.inicio.localeCompare(b.proximaHora!.inicio) || a.nombre.localeCompare(b.nombre));
}

/** La hora libre siguiente (`1`) o anterior (`-1`), aunque caiga en otro día; `null` si no hay más. */
export function horaVecina<T extends Pick<Turno, 'inicio'>>(turnos: T[], actual: T | null, paso: 1 | -1): T | null {
  if (!actual) return null;
  const i = turnos.findIndex((t) => t.inicio === actual.inicio);
  return i < 0 ? null : (turnos[i + paso] ?? null);
}
