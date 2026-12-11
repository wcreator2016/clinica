/** Sin el marco del sistema: la presentación, el acceso, los planes y las páginas para profesionales. */
export const RUTAS_SIN_MARCO = ['/', '/entrar', '/planes'];

export const esRutaSinMarco = (ruta: string) => RUTAS_SIN_MARCO.includes(ruta) || ruta.startsWith('/profesionales/');

/**
 * Lo personal pide sesión. El directorio, el mapa y las fichas se ven sin cuenta:
 * la cuenta se pide al reservar, y después se vuelve a la misma hora.
 */
// '/solicitudes' solo lleva a la Agenda, pero espera a la sesión como ella.
const RUTAS_CON_SESION = ['/citas', '/agenda', '/solicitudes', '/avisos', '/perfil'];

export const requiereSesion = (ruta: string) => RUTAS_CON_SESION.some((r) => ruta === r || ruta.startsWith(`${r}/`));

/** Destino tras entrar: solo rutas internas de la app (nunca otra web, ni la presentación o el acceso). */
export function destinoSeguro(volver: string | string[] | undefined): string {
  const v = Array.isArray(volver) ? volver[0] : volver;
  if (!v || !v.startsWith('/') || v.startsWith('//') || v.includes('\\') || esRutaSinMarco(v.split('?')[0])) {
    return '/buscar';
  }
  return v;
}

/** Ruta actual con sus parámetros, para volver a ella después de entrar. */
export function rutaActual(ruta: string): string {
  return typeof window === 'undefined' || !window.location ? ruta : `${window.location.pathname}${window.location.search}`;
}
