/** Dirección pública de la web, para las etiquetas que necesitan una URL completa (vista previa). */
export const URL_SITIO = (process.env.EXPO_PUBLIC_URL_SITIO || 'https://sanuapp.com').replace(/\/$/, '');
export const IMAGEN_SITIO = `${URL_SITIO}/og.jpg`;
export const DESCRIPCION_SITIO =
  'Encuentra profesionales de salud en Venezuela, mira en el mapa dónde atienden, reserva tu cita y llega con la ruta. En consultorio o en tu casa.';

/** Rutas que ponen su propio `MetaPagina`; las demás llevan el título «Sanu» del layout raíz. */
export const tieneMetaPropia = (ruta: string) => ruta === '/' || ruta === '/planes' || ruta.startsWith('/profesionales/');

/**
 * Título, descripción y vista previa de una página pública. React 19 sube estas etiquetas al `<head>`, también
 * en las páginas que se generan al construir (`web.output: "static"`), así que las ven los buscadores y las
 * vistas previas al compartir el enlace. La imagen, el nombre del sitio y el idioma, iguales en todas, van en
 * `app/+html.tsx`.
 */
export function MetaPagina({ titulo, descripcion = DESCRIPCION_SITIO, ruta }: { titulo: string; descripcion?: string; ruta: string }) {
  const url = `${URL_SITIO}${ruta}`;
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
