import { StyleSheet } from 'react-native';
import { alCambiarColores, ES_APP } from './tokens';

/**
 * Valores que dependen de los colores. En la app se vuelven a calcular cuando se pasa de claro a oscuro;
 * en la web los colores no cambian y se calculan una vez.
 */
export function porTema<T extends object>(crear: () => T): T {
  if (!ES_APP) return crear();
  let hecho: T | null = null;
  alCambiarColores(() => (hecho = null));
  return new Proxy({} as T, { get: (_, clave) => (hecho ??= crear())[clave as keyof T] });
}

type Hoja = Parameters<typeof StyleSheet.create>[0];

/** Como `StyleSheet.create`, pero sigue el aspecto claro u oscuro. */
export function crearEstilos<S extends Hoja>(crear: () => S & Hoja): Readonly<S> {
  return porTema<Readonly<S>>(() => StyleSheet.create<S>(crear()));
}
