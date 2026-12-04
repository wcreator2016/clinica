/** Rutas que se ven sin iniciar sesión: la presentación y el acceso. */
export const RUTAS_PUBLICAS = ['/', '/entrar'];

export const esRutaPublica = (ruta: string) => RUTAS_PUBLICAS.includes(ruta);

/** Destino tras entrar: solo rutas internas de la app (nunca otra web ni una pública). */
export function destinoSeguro(volver: string | string[] | undefined): string {
  const v = Array.isArray(volver) ? volver[0] : volver;
  if (!v || !v.startsWith('/') || v.startsWith('//') || v.includes('\\') || esRutaPublica(v.split('?')[0])) {
    return '/buscar';
  }
  return v;
}
