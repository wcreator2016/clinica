import { useSyncExternalStore } from 'react';
import { Dimensions } from 'react-native';

type Ventana = { width: number; height: number };

/** Lo que se usa al generar las páginas (no hay pantalla): el diseño estrecho, el de los teléfonos. */
const AL_GENERAR: Ventana = { width: 0, height: 0 };

let ultima: Ventana = AL_GENERAR;
function leer(): Ventana {
  const { width, height } = Dimensions.get('window');
  if (width !== ultima.width || height !== ultima.height) ultima = { width, height };
  return ultima;
}

function suscribir(avisar: () => void) {
  const s = Dimensions.addEventListener('change', avisar);
  return () => s.remove();
}

/**
 * Como `useWindowDimensions`, pero sin desajustes al cargar una página generada: mientras React toma el
 * HTML ya escrito usa el mismo tamaño con el que se generó, y justo después el de la pantalla real.
 */
export function useVentana(): Ventana {
  return useSyncExternalStore(suscribir, leer, () => AL_GENERAR);
}
