import { useSyncExternalStore } from 'react';
import { type Aspecto, guardarAspecto } from './aspecto';
import { ES_NOCHE, ponerColores } from './tokens';

const oyentes = new Set<() => void>();
type Velo = (aspecto: Aspecto, aplicar: () => void) => void;
let velo: Velo | null = null;

/** Quien tapa la pantalla con un fundido mientras cambian los colores. */
export function ponerVelo(v: Velo | null) {
  velo = v;
}

/** Cambia entre claro y oscuro al momento, sin cerrar la app ni perder la pantalla en la que se está. */
export function elegirAspecto(aspecto: Aspecto) {
  guardarAspecto(aspecto);
  const aplicar = () => {
    ponerColores(aspecto);
    oyentes.forEach((avisar) => avisar());
  };
  if (velo) velo(aspecto, aplicar);
  else aplicar();
}

const oir = (avisar: () => void) => {
  oyentes.add(avisar);
  return () => void oyentes.delete(avisar);
};

/** Si la app está en oscuro; quien lo usa se redibuja al cambiar. */
export const useNoche = () => useSyncExternalStore(oir, () => ES_NOCHE, () => ES_NOCHE);
