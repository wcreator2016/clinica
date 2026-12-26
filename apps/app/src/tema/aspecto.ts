import { reloadAppAsync } from 'expo';
import * as SecureStore from 'expo-secure-store';

/** Aspecto de la app de Android y iPhone: «Cristal» (claro, el de siempre) o «Noche» (oscuro). */
export type Aspecto = 'cristal' | 'noche';

const CLAVE = 'sanu.aspecto';

/** Se lee al arrancar, sin esperas: los colores se calculan una sola vez. */
export function aspectoGuardado(): Aspecto {
  try {
    return SecureStore.getItem(CLAVE) === 'noche' ? 'noche' : 'cristal';
  } catch {
    return 'cristal';
  }
}

/** Guarda el aspecto y vuelve a abrir la app, porque los estilos se calculan al arrancar. */
export async function elegirAspecto(aspecto: Aspecto) {
  SecureStore.setItem(CLAVE, aspecto);
  await reloadAppAsync('Cambio de aspecto');
}
