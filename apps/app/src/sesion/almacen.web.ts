/**
 * En web no hay almacén seguro del sistema: se usa localStorage.
 * Pendiente para producción: pasar la sesión web a una cookie httpOnly.
 */
const CLAVE = 'clinic.sesion';

export const almacen = {
  leer: async () => globalThis.localStorage?.getItem(CLAVE) ?? null,
  guardar: async (token: string) => globalThis.localStorage?.setItem(CLAVE, token),
  borrar: async () => globalThis.localStorage?.removeItem(CLAVE),
};
