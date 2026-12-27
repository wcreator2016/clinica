import * as SecureStore from 'expo-secure-store';

/** Aspecto de la app de Android y iPhone: «Cristal» (claro, el de siempre) o «Noche» (oscuro). */
export type Aspecto = 'cristal' | 'noche';

const CLAVE = 'sanu.aspecto';

/** Se lee al arrancar, sin esperas. */
export function aspectoGuardado(): Aspecto {
  try {
    return SecureStore.getItem(CLAVE) === 'noche' ? 'noche' : 'cristal';
  } catch {
    return 'cristal';
  }
}

export function guardarAspecto(aspecto: Aspecto) {
  try {
    SecureStore.setItem(CLAVE, aspecto);
  } catch {
    // Se verá bien ahora; al reabrir la app volverá al anterior.
  }
}
