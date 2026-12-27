import * as SecureStore from 'expo-secure-store';

/** Lo que el teléfono recuerda sin cuenta. Si el almacén falla, la app sigue como la primera vez. */
type Clave = 'ciudad' | 'entrada' | 'bienvenida';

export function leerPreferencia(clave: Clave): string | null {
  try {
    return SecureStore.getItem(`sanu.${clave}`);
  } catch {
    return null;
  }
}

export function guardarPreferencia(clave: Clave, valor: string) {
  try {
    SecureStore.setItem(`sanu.${clave}`, valor);
  } catch {
    // Sin guardar: se volverá a preguntar la próxima vez.
  }
}
