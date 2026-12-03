/**
 * Tokens de diseño de Clinic. La fuente de verdad es DESIGN.md (raíz del
 * proyecto); si cambia un valor allí, se cambia aquí.
 */
export const colores = {
  fondo: '#F3F2EE',
  superficie: '#FDFDFB',
  superficie2: '#F6F5F1',
  linea: '#E3E2DC',
  tinta: '#1B2233',
  tintaHover: '#2E3650',
  tinta2: '#3A4152',
  tenue: '#5A6070',
  sobreTinta: '#FFFFFF',
  agua: '#78CDBE',
  aguaHover: '#62C2B1',
  aguaSuave: '#DAF1EC',
  aguaTexto: '#0A6557',
  error: '#B42318',
} as const;

/** Lavados pastel: solo detrás de la foto o las iniciales de cada médico. */
export const lavados = ['#FCDFCB', '#FBE6BF', '#D4EEDB', '#D7E4F8', '#CCEDEE'] as const;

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
  atendida: { fondo: '#E8E7E2', texto: '#3A4152', etiqueta: 'Atendida' },
  no_asistio: { fondo: '#E8E7E2', texto: '#3A4152', etiqueta: 'No asistió' },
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
    shadowColor: colores.tinta,
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
} as const;
