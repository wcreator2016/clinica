/**
 * Tokens de diseño de Sanu. La fuente de verdad es DESIGN.md (raíz del
 * proyecto); si cambia un valor allí, se cambia aquí.
 */
import { paletaGuardada, paletas } from './paletas';

const paleta = paletas[paletaGuardada()];

export const colores = paleta.colores;

/** App de Android o iPhone: estilo «Blanco», plano y sin sombras (DESIGN.md, App móvil). */
export const ES_APP = !!process.env.EXPO_OS && process.env.EXPO_OS !== 'web';

/** Fondo de la pantalla de inicio de la app: gris claro para que los bloques blancos se distingan. */
export const fondoBloques = '#F1F2F4';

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
  atendida: { fondo: ES_APP ? '#F3F4F6' : '#E8E7E2', texto: '#3A4152', etiqueta: 'Atendida' },
  no_asistio: { fondo: ES_APP ? '#F3F4F6' : '#E8E7E2', texto: '#3A4152', etiqueta: 'No asistió' },
};

export const fuentes = {
  media: 'Urbanist_500Medium',
  semi: 'Urbanist_600SemiBold',
  negrita: 'Urbanist_700Bold',
} as const;

export const tipografia = {
  display: { fontFamily: fuentes.semi, fontSize: 32, lineHeight: 37, letterSpacing: -0.3 },
  titulo: { fontFamily: fuentes.semi, fontSize: 24, lineHeight: 29 },
  subtitulo: { fontFamily: fuentes.semi, fontSize: 20, lineHeight: 26 },
  encabezado: { fontFamily: fuentes.semi, fontSize: 17, lineHeight: 23 },
  cuerpo: { fontFamily: fuentes.media, fontSize: 16, lineHeight: 24 },
  cuerpoSm: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20 },
  etiqueta: { fontFamily: fuentes.semi, fontSize: 13, lineHeight: 17, letterSpacing: 0.13 },
} as const;

export type VarianteTexto = keyof typeof tipografia;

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
