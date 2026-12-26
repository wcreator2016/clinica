/**
 * Paletas de prueba (DESIGN.md). Todas cumplen contraste 4,5:1 en sus combinaciones de texto.
 * «agua» es el nombre histórico del color de acento: en cada paleta es otro color.
 * En la web se elige con el selector de paleta (solo en desarrollo) y se guarda en el navegador.
 */
export interface Paleta {
  nombre: string;
  descripcion: string;
  colores: {
    fondo: string;
    superficie: string;
    superficie2: string;
    linea: string;
    lineaFuerte: string;
    tinta: string;
    tintaHover: string;
    tinta2: string;
    tenue: string;
    sobreTinta: string;
    /** Texto secundario sobre fondo oscuro. */
    sobreTintaSuave: string;
    /** Texto terciario sobre fondo oscuro. */
    sobreTintaTenue: string;
    agua: string;
    aguaHover: string;
    aguaSuave: string;
    aguaBorde: string;
    aguaTexto: string;
    /** Texto e iconos encima del acento. */
    sobreAgua: string;
    /** Relleno de los botones principales y de lo elegido (pestañas, chips, días). */
    relleno: string;
    rellenoHover: string;
    error: string;
  };
  /** Tono de las sombras, en «r, g, b»: azulado en las paletas brillantes. */
  sombra: string;
  /** Lavados pastel detrás de las iniciales de cada médico. */
  lavados: readonly [string, string, string, string, string];
}

export const paletas = {
  blanco: {
    nombre: 'Blanco (app móvil)',
    descripcion: 'Fondo blanco, grises neutros y azul solo en lo que se toca. Es la de la app de Android y iPhone.',
    colores: {
      fondo: '#FFFFFF',
      superficie: '#FFFFFF',
      superficie2: '#F3F4F6',
      linea: '#E9EBEF',
      lineaFuerte: '#CBCFD6',
      tinta: '#14161F',
      tintaHover: '#2A2D3A',
      tinta2: '#3B3F4C',
      tenue: '#626775',
      sobreTinta: '#FFFFFF',
      sobreTintaSuave: '#C9CCD6',
      sobreTintaTenue: '#9A9FAD',
      agua: '#3553E6',
      aguaHover: '#2743CC',
      aguaSuave: '#EBEFFE',
      aguaBorde: '#C3CEFB',
      aguaTexto: '#2F4FE0',
      sobreAgua: '#FFFFFF',
      relleno: '#3553E6',
      rellenoHover: '#2743CC',
      error: '#C92F43',
    },
    sombra: '20, 22, 31',
    lavados: ['#F3F4F6', '#F3F4F6', '#F3F4F6', '#F3F4F6', '#F3F4F6'],
  },
  indigo: {
    nombre: 'Índigo (nueva)',
    descripcion: 'Fondo casi blanco, tarjetas blancas, cabeceras claras con halos y azul intenso con texto blanco.',
    colores: {
      fondo: '#F7F9FE',
      superficie: '#FFFFFF',
      superficie2: '#F3F6FE',
      linea: '#E6E9F3',
      lineaFuerte: '#C9CEDC',
      tinta: '#1A1F36',
      tintaHover: '#2A3150',
      tinta2: '#3A4160',
      tenue: '#5F6684',
      sobreTinta: '#FFFFFF',
      sobreTintaSuave: '#C9CEE0',
      sobreTintaTenue: '#9AA1BD',
      agua: '#4567F5',
      aguaHover: '#3157F5',
      aguaSuave: '#E6EBFE',
      aguaBorde: '#B9C7FB',
      aguaTexto: '#2E48C7',
      sobreAgua: '#FFFFFF',
      relleno: '#4567F5',
      rellenoHover: '#3157F5',
      error: '#C92F43',
    },
    sombra: '40, 56, 120',
    lavados: ['#DDE5FD', '#D5EEF2', '#F6E7C9', '#D6F0E0', '#F8DDD3'],
  },
  menta: {
    nombre: 'Menta (anterior)',
    descripcion: 'Crema, azul noche y verde menta.',
    colores: {
      fondo: '#F3F2EE',
      superficie: '#FDFDFB',
      superficie2: '#F6F5F1',
      linea: '#E3E2DC',
      lineaFuerte: '#C9C8C1',
      tinta: '#1B2233',
      tintaHover: '#2E3650',
      tinta2: '#3A4152',
      tenue: '#5A6070',
      sobreTinta: '#FFFFFF',
      sobreTintaSuave: '#C9CDD8',
      sobreTintaTenue: '#9AA0AE',
      agua: '#78CDBE',
      aguaHover: '#62C2B1',
      aguaSuave: '#DAF1EC',
      aguaBorde: '#BFE5DD',
      aguaTexto: '#0A6557',
      sobreAgua: '#1B2233',
      relleno: '#1B2233',
      rellenoHover: '#2E3650',
      error: '#B42318',
    },
    sombra: '27, 34, 51',
    lavados: ['#FCDFCB', '#FBE6BF', '#D4EEDB', '#D7E4F8', '#CCEDEE'],
  },
  oceano: {
    nombre: 'Océano (anterior)',
    descripcion: 'Blanco frío, azul marino y celeste. La más «clínica».',
    colores: {
      fondo: '#F3F6FA',
      superficie: '#FFFFFF',
      superficie2: '#EEF2F8',
      linea: '#DCE3EE',
      lineaFuerte: '#B9C4D4',
      tinta: '#0E2A47',
      tintaHover: '#1C3D63',
      tinta2: '#33475E',
      tenue: '#56677C',
      sobreTinta: '#FFFFFF',
      sobreTintaSuave: '#C6D3E3',
      sobreTintaTenue: '#9DB0C6',
      agua: '#8EC5FF',
      aguaHover: '#74B6FF',
      aguaSuave: '#E1EFFF',
      aguaBorde: '#BCD9FB',
      aguaTexto: '#0B5394',
      sobreAgua: '#0E2A47',
      relleno: '#0E2A47',
      rellenoHover: '#1C3D63',
      error: '#B42318',
    },
    sombra: '14, 42, 71',
    lavados: ['#DCEBFF', '#E3F4EC', '#FFF1D6', '#EDE7FB', '#FDE4E1'],
  },
  coral: {
    nombre: 'Coral',
    descripcion: 'Arena cálida, carbón y coral. Cercana y amable.',
    colores: {
      fondo: '#FBF6F1',
      superficie: '#FFFDFA',
      superficie2: '#F7EFE7',
      linea: '#EBDFD3',
      lineaFuerte: '#D3C1B0',
      tinta: '#2A2522',
      tintaHover: '#433A35',
      tinta2: '#4A403A',
      tenue: '#6A5E56',
      sobreTinta: '#FFFFFF',
      sobreTintaSuave: '#D9CFC8',
      sobreTintaTenue: '#B0A49B',
      agua: '#F4A58A',
      aguaHover: '#F0906F',
      aguaSuave: '#FDE5DB',
      aguaBorde: '#F7C9B6',
      aguaTexto: '#9A3A1A',
      sobreAgua: '#2A2522',
      relleno: '#2A2522',
      rellenoHover: '#433A35',
      error: '#B42318',
    },
    sombra: '42, 37, 34',
    lavados: ['#FDE1D3', '#FBEBC4', '#DCEFDF', '#E2E6F7', '#F6DDE8'],
  },
  salvia: {
    nombre: 'Salvia',
    descripcion: 'Hueso, verde bosque y salvia. Tranquila y natural.',
    colores: {
      fondo: '#F4F5EF',
      superficie: '#FDFDFA',
      superficie2: '#EEF0E7',
      linea: '#DDE1D3',
      lineaFuerte: '#BFC6B1',
      tinta: '#1E2B22',
      tintaHover: '#2F4134',
      tinta2: '#3A4A3F',
      tenue: '#58665C',
      sobreTinta: '#FFFFFF',
      sobreTintaSuave: '#CAD4CC',
      sobreTintaTenue: '#9EACA2',
      agua: '#B5D99C',
      aguaHover: '#A2CE85',
      aguaSuave: '#E6F2DC',
      aguaBorde: '#CCE5B9',
      aguaTexto: '#3A661D',
      sobreAgua: '#1E2B22',
      relleno: '#1E2B22',
      rellenoHover: '#2F4134',
      error: '#B42318',
    },
    sombra: '30, 43, 34',
    lavados: ['#E3F0D5', '#F7E8C8', '#DDEBF2', '#F2DFD6', '#E9E2F2'],
  },
  ciruela: {
    nombre: 'Ciruela',
    descripcion: 'Lino, ciruela oscuro y miel. Elegante y distinta.',
    colores: {
      fondo: '#F7F3EE',
      superficie: '#FFFDFA',
      superficie2: '#F1EBE3',
      linea: '#E5DCD1',
      lineaFuerte: '#CDBFB0',
      tinta: '#2D1B33',
      tintaHover: '#45304D',
      tinta2: '#4A3A50',
      tenue: '#6A5C6F',
      sobreTinta: '#FFFFFF',
      sobreTintaSuave: '#D8CCDD',
      sobreTintaTenue: '#AC9DB2',
      agua: '#E8C07D',
      aguaHover: '#E2B263',
      aguaSuave: '#F8ECD5',
      aguaBorde: '#EFD7AC',
      aguaTexto: '#7F520A',
      sobreAgua: '#2D1B33',
      relleno: '#2D1B33',
      rellenoHover: '#45304D',
      error: '#B42318',
    },
    sombra: '45, 27, 51',
    lavados: ['#F6E3C3', '#EBDDF0', '#DDEBE2', '#F7DCD6', '#DCE5F4'],
  },
} satisfies Record<string, Paleta>;

export type IdPaleta = keyof typeof paletas;

export const PALETA_POR_DEFECTO: IdPaleta = 'indigo';
const CLAVE = 'clinic.paleta';

const esIdPaleta = (v: unknown): v is IdPaleta => typeof v === 'string' && v in paletas;

/** Paleta guardada en el navegador; en el móvil, la de por defecto. */
export function paletaGuardada(): IdPaleta {
  // La app de Android y iPhone tiene su propio estilo; `EXPO_OS` lo fija Expo al compilar.
  if (process.env.EXPO_OS && process.env.EXPO_OS !== 'web') return 'blanco';
  try {
    const v = typeof localStorage === 'undefined' ? null : localStorage.getItem(CLAVE);
    return esIdPaleta(v) ? v : PALETA_POR_DEFECTO;
  } catch {
    return PALETA_POR_DEFECTO;
  }
}

/** Guarda la paleta y recarga: los estilos se calculan al arrancar. */
export function elegirPaleta(id: IdPaleta) {
  localStorage.setItem(CLAVE, id);
  window.location.reload();
}
