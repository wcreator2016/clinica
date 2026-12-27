/** Sin el marco del sistema: la presentación, el acceso, los planes, lo legal y las páginas para profesionales. */
export const RUTAS_SIN_MARCO = ['/', '/entrar', '/clave', '/planes', '/registro-profesional', '/registro-negocio', '/terminos', '/privacidad', '/contacto'];

export const esRutaSinMarco = (ruta: string) => RUTAS_SIN_MARCO.includes(ruta) || ruta.startsWith('/profesionales/');

/**
 * Lo personal pide sesión. El directorio, el mapa y las fichas se ven sin cuenta:
 * la cuenta se pide al reservar, y después se vuelve a la misma hora.
 */
// '/solicitudes' solo lleva a la Agenda, pero espera a la sesión como ella.
const RUTAS_CON_SESION = ['/citas', '/agenda', '/solicitudes', '/avisos', '/perfil', '/admin', '/negocio', '/servicios'];

export const requiereSesion = (ruta: string) => RUTAS_CON_SESION.some((r) => ruta === r || ruta.startsWith(`${r}/`));

/** Las secciones propias de cada rol: un médico no tiene «Mis citas», un paciente no tiene Agenda. */
const SOLO_PACIENTE = ['/citas'];
const SOLO_MEDICO = ['/agenda', '/horarios', '/calendario', '/solicitudes'];
const SOLO_ADMIN = ['/admin'];
const SOLO_NEGOCIO = ['/negocio'];
const enAlguna = (ruta: string, lista: string[]) => lista.some((r) => ruta === r || ruta.startsWith(`${r}/`));

// La app de Android y iPhone tiene su pantalla de inicio; en la web, el paciente empieza en el directorio.
const INICIO_PACIENTE = process.env.EXPO_OS && process.env.EXPO_OS !== 'web' ? '/inicio' : '/buscar';

/** Inicio de cada rol: el médico, su Agenda; el equipo de Sanu, su panel; los demás, el suyo. */
export const inicioDe = (rol: string | undefined) =>
  rol === 'medico' ? '/agenda' : rol === 'admin' ? '/admin' : rol === 'negocio' ? '/negocio' : INICIO_PACIENTE;

/**
 * Destino tras entrar: solo rutas internas de la app (nunca otra web, ni la presentación o el acceso).
 * Sin destino válido, el inicio del rol; si el destino es una sección del otro rol, también.
 */
export function destinoSeguro(volver: string | string[] | undefined, rol?: string): string {
  const v = Array.isArray(volver) ? volver[0] : volver;
  if (!v || !v.startsWith('/') || v.startsWith('//') || v.includes('\\') || esRutaSinMarco(v.split('?')[0])) {
    return inicioDe(rol);
  }
  const ruta = v.split('?')[0];
  if (
    (rol === 'medico' && enAlguna(ruta, SOLO_PACIENTE)) ||
    (rol && rol !== 'medico' && enAlguna(ruta, SOLO_MEDICO)) ||
    (rol && rol !== 'admin' && enAlguna(ruta, SOLO_ADMIN)) ||
    (rol && rol !== 'negocio' && enAlguna(ruta, SOLO_NEGOCIO)) ||
    (rol === 'negocio' && enAlguna(ruta, [...SOLO_PACIENTE, ...SOLO_MEDICO]))
  ) {
    return inicioDe(rol);
  }
  return v;
}

/** Ruta actual con sus parámetros, para volver a ella después de entrar. */
export function rutaActual(ruta: string): string {
  return typeof window === 'undefined' || !window.location ? ruta : `${window.location.pathname}${window.location.search}`;
}
