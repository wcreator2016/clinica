import * as SecureStore from 'expo-secure-store';

/** Token de sesión en el almacén seguro del teléfono (Keychain / Keystore). */
const CLAVE = 'clinic.sesion';

export const almacen = {
  leer: () => SecureStore.getItemAsync(CLAVE),
  guardar: (token: string) => SecureStore.setItemAsync(CLAVE, token),
  borrar: () => SecureStore.deleteItemAsync(CLAVE),
};
