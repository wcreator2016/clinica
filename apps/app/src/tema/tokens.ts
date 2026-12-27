/**
 * Tokens de diseño de Sanu. La fuente de verdad es DESIGN.md (raíz del
 * proyecto); si cambia un valor allí, se cambia aquí.
 */
import { type IdPaleta, paletaGuardada, paletas } from './paletas';

const idPaleta: IdPaleta = paletaGuardada();
const paleta = paletas[idPaleta];

/** Los colores en uso. En la app el objeto es siempre el mismo y cambia por dentro al pasar de claro a oscuro. */
export const colores = { ...paleta.colores };

/** App de Android o iPhone: tarjetas limpias, letra y botones grandes (DESIGN.md, App móvil). */
export const ES_APP = !!process.env.EXPO_OS && process.env.EXPO_OS !== 'web';

/** La app en su aspecto oscuro. */
export let ES_NOCHE = idPaleta === 'noche';

/** Texto de aviso (faltan datos, por confirmar) directamente sobre el fondo. */
const avisoDe = () => (ES_NOCHE ? '#FFD58A' : ES_APP ? '#633F00' : '#7A4F00');
export let colorAviso = avisoDe();

/** Borde fino de las tarjetas, los campos y la barra de la app. */
export let bordeVidrio: string = colores.linea;

/** Lo elegido (pestaña, chip, día). En la app, el azul vivo de Sanu en los dos aspectos. El texto encima, `sobreRelleno`. */
export const fondoActivo: string = ES_APP ? '#1A50FF' : colores.relleno;

/** Texto encima del botón principal y de lo elegido. */
export const sobreRelleno = ES_APP ? '#FFFFFF' : colores.sobreTinta;

/** Hay hora, verificado, abierto. */
const verdeDe = () => ({ punto: '#10B981', texto: ES_NOCHE ? '#5EE0B0' : '#0B6B4C', fondo: ES_NOCHE ? 'rgba(16, 185, 129, 0.18)' : '#DDF6EC' });
export const verde = verdeDe();

/** Orientar («¿No sabes cuál?») y a domicilio. */
const ambarDe = () => ({ punto: '#F59E0B', texto: colorAviso, fondo: ES_NOCHE ? 'rgba(245, 158, 11, 0.12)' : '#FFF7ED', borde: 'rgba(245, 158, 11, 0.45)' });
export const ambar = ambarDe();

/** Un color por servicio, el mismo en Inicio y en el mapa de la app: `icono` lleva encima blanco; `fondo` y `borde`, la tarjeta. */
const serviciosDe = () => {
  const s = (icono: [string, string], claro: [string, string], oscuro: [string, string]) => {
    const [fondo, borde] = ES_NOCHE ? oscuro : claro;
    return { icono, fondo, borde };
  };
  return {
    farmacias: s(['#00A06C', '#007E57'], ['#DDFBEE', '#B4EFD8'], ['#0B2D27', '#145144']),
    clinicas: s(['#F2543A', '#CF3019'], ['#FFE9E4', '#FFCABF'], ['#381B1F', '#662E2F']),
    examenes: s(['#8560FF', '#5B36E6'], ['#ECE7FF', '#D4C9FF'], ['#211B48', '#40348A']),
    domicilio: s(['#EE8A00', '#C46400'], ['#FFF0D1', '#FFDC9A'], ['#332512', '#634817']),
    traslados: s(['#0E95D4', '#0570B0'], ['#DDF4FF', '#AEE0FB'], ['#0C2C42', '#174F73']),
  };
};
export const servicios = serviciosDe();
export type Servicio = keyof typeof servicios;

const alCambiar = new Set<() => void>();
/** Avisa a lo que se calculó con los colores de antes (ver `porTema`). */
export const alCambiarColores = (avisar: () => void) => void alCambiar.add(avisar);

/** Solo la app: pone los colores claros u oscuros. Se usa desde `elegirAspecto`, que además redibuja las pantallas. */
export function ponerColores(id: 'cristal' | 'noche') {
  ES_NOCHE = id === 'noche';
  Object.assign(colores, paletas[id].colores);
  colorAviso = avisoDe();
  bordeVidrio = colores.linea;
  Object.assign(verde, verdeDe());
  Object.assign(ambar, ambarDe());
  Object.assign(servicios, serviciosDe());
  alCambiar.forEach((avisar) => avisar());
}

/** Tono de las sombras («r, g, b») para usar en CSS, dentro de rgba(). */
export const tonoSombra = paleta.sombra;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ');

/** Sombras para la web: tarjetas suaves y el brillo de color debajo de los botones principales. */
export const sombrasWeb = {
  tarjeta: `0 1px 2px rgba(${paleta.sombra}, 0.05), 0 14px 34px -18px rgba(${paleta.sombra}, 0.28)`,
  elevada: `0 2px 8px rgba(${paleta.sombra}, 0.08), 0 34px 70px -26px rgba(${paleta.sombra}, 0.36)`,
  brillo: `0 10px 24px -12px rgba(${rgb(paleta.colores.relleno)}, 0.55)`,
};

/**
 * Fondos de las cabeceras. «aurora»: superficie clara con halos de color (cabeceras de página).
 * «vivo»: degradado del acento para la pieza principal, con texto blanco encima.
 */
export const fondosWeb = {
  aurora: [
    `radial-gradient(55% 95% at 100% 0%, rgba(${rgb(paleta.colores.agua)}, 0.22) 0%, transparent 70%)`,
    'radial-gradient(45% 85% at 72% 115%, rgba(80, 200, 220, 0.16) 0%, transparent 70%)',
    'radial-gradient(40% 70% at 0% 0%, rgba(180, 160, 255, 0.16) 0%, transparent 70%)',
    paleta.colores.superficie,
  ].join(', '),
  vivo: [
    'radial-gradient(60% 90% at 100% 0%, rgba(255, 255, 255, 0.28) 0%, transparent 65%)',
    `linear-gradient(135deg, ${paleta.colores.aguaHover} 0%, ${paleta.colores.agua} 50%, color-mix(in srgb, ${paleta.colores.agua} 62%, #FFFFFF) 100%)`,
  ].join(', '),
};

/** Lavados pastel: solo detrás de la foto o las iniciales de cada médico. */
export const lavados = paleta.lavados;

/** Letras encima de un lavado: oscuras también con la app en oscuro. */
export const tintaLavado = ES_APP ? '#2A3150' : paleta.colores.tinta2;

/** El mismo médico siempre con el mismo lavado. */
export function lavadoDe(id: string): string {
  let suma = 0;
  for (let i = 0; i < id.length; i++) suma = (suma * 31 + id.charCodeAt(i)) >>> 0;
  return lavados[suma % lavados.length];
}

export type EstadoCita =
  | 'pendiente'
  | 'confirmada'
  | 'cambio_propuesto'
  | 'rechazada'
  | 'vencida'
  | 'cancelada'
  | 'atendida'
  | 'no_asistio';

/** Cada estado con fondo, texto y palabra; el icono lo pone el componente. */
export const estadosCita: Record<EstadoCita, { fondo: string; texto: string; etiqueta: string }> = {
  pendiente: { fondo: '#FBE6BF', texto: '#7A4F00', etiqueta: 'Pendiente' },
  confirmada: { fondo: '#D4EEDB', texto: '#1D6B3A', etiqueta: 'Confirmada' },
  cambio_propuesto: { fondo: '#D7E4F8', texto: '#1F4F99', etiqueta: 'Cambio propuesto' },
  rechazada: { fondo: '#F6DAD5', texto: '#9B2C1F', etiqueta: 'Rechazada' },
  vencida: { fondo: '#F6DAD5', texto: '#9B2C1F', etiqueta: 'Vencida' },
  cancelada: { fondo: '#F6DAD5', texto: '#9B2C1F', etiqueta: 'Cancelada' },
  atendida: { fondo: ES_APP ? '#E3E6F2' : '#E8E7E2', texto: '#3A4152', etiqueta: 'Atendida' },
  no_asistio: { fondo: ES_APP ? '#E3E6F2' : '#E8E7E2', texto: '#3A4152', etiqueta: 'No asistió' },
};

export const fuentes = {
  media: 'Urbanist_500Medium',
  semi: 'Urbanist_600SemiBold',
  negrita: 'Urbanist_700Bold',
} as const;

/** En la app todo es más grande: la mayoría de quienes la usan son personas mayores. */
const tipografiaApp = {
  display: { fontFamily: fuentes.negrita, fontSize: 34, lineHeight: 38, letterSpacing: -0.9 },
  titulo: { fontFamily: fuentes.negrita, fontSize: 28, lineHeight: 33, letterSpacing: -0.6 },
  subtitulo: { fontFamily: fuentes.negrita, fontSize: 23, lineHeight: 28, letterSpacing: -0.4 },
  encabezado: { fontFamily: fuentes.semi, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  cuerpo: { fontFamily: fuentes.media, fontSize: 18, lineHeight: 25 },
  cuerpoSm: { fontFamily: fuentes.media, fontSize: 16, lineHeight: 22 },
  etiqueta: { fontFamily: fuentes.semi, fontSize: 15, lineHeight: 20, letterSpacing: 0 },
} as const;

const tipografiaWeb = {
  display: { fontFamily: fuentes.semi, fontSize: 32, lineHeight: 37, letterSpacing: -0.3 },
  titulo: { fontFamily: fuentes.semi, fontSize: 24, lineHeight: 29 },
  subtitulo: { fontFamily: fuentes.semi, fontSize: 20, lineHeight: 26 },
  encabezado: { fontFamily: fuentes.semi, fontSize: 17, lineHeight: 23 },
  cuerpo: { fontFamily: fuentes.media, fontSize: 16, lineHeight: 24 },
  cuerpoSm: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20 },
  etiqueta: { fontFamily: fuentes.semi, fontSize: 13, lineHeight: 17, letterSpacing: 0.13 },
} as const;

export type VarianteTexto = keyof typeof tipografiaWeb;

export const tipografia: Record<VarianteTexto, { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing?: number }> = ES_APP
  ? tipografiaApp
  : tipografiaWeb;

export const radios = { sm: 10, md: 14, lg: 20, xl: 26, completo: 999 } as const;
export const espacios = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

/** Zona táctil mínima (DESIGN.md: 48 px, por los usuarios mayores). */
export const TOQUE_MINIMO = 48;

export const sombras = {
  tarjeta: {
    shadowColor: `rgb(${paleta.sombra})`,
    shadowOpacity: ES_APP ? 0 : 0.1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: ES_APP ? 0 : 2,
  },
} as const;
