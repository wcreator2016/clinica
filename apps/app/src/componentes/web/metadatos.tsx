import { useEffect } from 'react';

/** Dirección pública de la web, para las etiquetas que necesitan una URL completa (vista previa). */
export const URL_SITIO = (process.env.EXPO_PUBLIC_URL_SITIO || 'https://sanuapp.com').replace(/\/$/, '');
export const IMAGEN_SITIO = `${URL_SITIO}/og.jpg`;
export const DESCRIPCION_SITIO =
  'Encuentra profesionales de salud en Venezuela, mira en el mapa dónde atienden, reserva tu cita y llega con la ruta. En consultorio o en tu casa.';

/** Páginas que ponen su propio título: la portada, los planes, las de cada área y las fichas (llevan el nombre). */
export const tieneMetaPropia = (ruta: string) =>
  ruta === '/' || ruta === '/planes' || ['/profesionales/', '/medico/', '/clinica/', '/lugar/'].some((r) => ruta.startsWith(r));

/** Título y, en las públicas, descripción de las páginas de ruta fija. Los pone el layout raíz. */
const PAGINAS: Record<string, { titulo: string; descripcion?: string }> = {
  '/buscar': {
    titulo: 'Directorio de salud en Venezuela · Sanu',
    descripcion: 'Busca médicos, terapeutas, enfermeros, clínicas, farmacias y laboratorios por especialidad o ciudad, y reserva tu cita.',
  },
  '/mapa': {
    titulo: 'Médicos, clínicas y farmacias cerca de mí · Sanu',
    descripcion: 'Mira en el mapa los consultorios, clínicas, farmacias y laboratorios que tienes cerca y cómo llegar.',
  },
  '/entrar': { titulo: 'Inicia sesión o crea tu cuenta · Sanu', descripcion: 'Entra en Sanu para reservar y gestionar tus citas médicas.' },
  '/registro-profesional': {
    titulo: 'Registro para profesionales de salud · Sanu Pro',
    descripcion: 'Crea tu cuenta de Sanu Pro, publica tu ficha en el directorio y recibe citas en consultorio o a domicilio.',
  },
  '/registro-negocio': {
    titulo: 'Registra tu clínica, farmacia o servicio · Sanu',
    descripcion: 'Da de alta tu clínica, farmacia, laboratorio, servicio de traslados o servicio técnico en Sanu.',
  },
  '/terminos': { titulo: 'Términos y condiciones · Sanu', descripcion: 'Las reglas para usar Sanu, en palabras sencillas.' },
  '/privacidad': { titulo: 'Política de privacidad · Sanu', descripcion: 'Qué datos pide Sanu, para qué los usa y quién los ve.' },
  '/contacto': { titulo: 'Contacto · Sanu', descripcion: 'Escribe al equipo de Sanu: preguntas, problemas o tu ficha profesional.' },
  '/clave': { titulo: 'Recupera tu contraseña · Sanu' },
  '/agenda': { titulo: 'Agenda · Sanu' },
  '/horarios': { titulo: 'Horarios · Sanu' },
  '/citas': { titulo: 'Mis citas · Sanu' },
  '/avisos': { titulo: 'Bandeja · Sanu' },
  '/perfil': { titulo: 'Perfil · Sanu' },
  '/negocio': { titulo: 'Mi negocio · Sanu' },
  '/servicios': { titulo: 'Servicios · Sanu' },
  '/admin': { titulo: 'Revisión · Sanu' },
};

/** Las etiquetas de una página de ruta fija; las privadas solo llevan el título. */
export function MetaRuta({ ruta }: { ruta: string }) {
  const p = PAGINAS[ruta] ?? PAGINAS[`/${ruta.split('/')[1]}`];
  if (!p) return <title>Sanu</title>;
  return p.descripcion ? <MetaPagina titulo={p.titulo} descripcion={p.descripcion} ruta={ruta} /> : <title>{p.titulo}</title>;
}

/**
 * El `<title>` del HTML generado se queda en la página, detrás del que pone React al arrancar (que es el que
 * vale): se quita para que haya uno solo.
 */
export function useTituloUnico() {
  useEffect(() => {
    document.head.querySelectorAll('title').forEach((t, i) => i > 0 && t.remove());
  }, []);
}

/**
 * Título, descripción y vista previa de una página pública. React 19 sube estas etiquetas al `<head>`, también
 * en las páginas que se generan al construir (`web.output: "static"`), así que las ven los buscadores y las
 * vistas previas al compartir el enlace. La imagen, el nombre del sitio y el idioma, iguales en todas, van en
 * `app/+html.tsx`.
 */
export function MetaPagina({ titulo, descripcion = DESCRIPCION_SITIO, ruta }: { titulo: string; descripcion?: string; ruta: string }) {
  const url = `${URL_SITIO}${ruta}`;
  useTituloUnico();
  return (
    <>
      <title>{titulo}</title>
      <meta name="description" content={descripcion} />
      <meta property="og:title" content={titulo} />
      <meta property="og:description" content={descripcion} />
      <meta property="og:url" content={url} />
      <meta name="twitter:title" content={titulo} />
      <meta name="twitter:description" content={descripcion} />
      <link rel="canonical" href={url} />
    </>
  );
}
