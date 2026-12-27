/** Comprobaciones de los formularios de acceso, las mismas que hace la API: así no se envía lo que va a rechazar. */
export const correoValido = (c: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.trim());

export type CampoAcceso = 'nombre' | 'correo' | 'telefono' | 'clave';

/** El primer dato que falta o está mal, en el orden en que se ven; `null` si está todo. */
export function primeraFalta(datos: Partial<Record<CampoAcceso, string>>, claveNueva: boolean): { campo: CampoAcceso; mensaje: string } | null {
  const { nombre, correo, telefono, clave } = datos;
  if (nombre !== undefined && nombre.trim().length < 2) return { campo: 'nombre', mensaje: 'Escribe tu nombre completo.' };
  if (correo !== undefined && !correoValido(correo)) return { campo: 'correo', mensaje: correo.trim() ? 'Revisa tu correo.' : 'Escribe tu correo.' };
  if (telefono !== undefined && telefono.replace(/\D/g, '').length < 7) return { campo: 'telefono', mensaje: telefono.trim() ? 'Revisa tu teléfono.' : 'Escribe tu teléfono.' };
  if (clave !== undefined && !clave) return { campo: 'clave', mensaje: 'Escribe tu contraseña.' };
  if (clave !== undefined && claveNueva && clave.length < 8) return { campo: 'clave', mensaje: 'Usa al menos 8 caracteres.' };
  return null;
}
