import { Urbanist_500Medium, Urbanist_600SemiBold, Urbanist_700Bold } from '@expo-google-fonts/urbanist';
import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';
import { IMAGEN_SITIO } from '@/componentes/web/metadatos';

/**
 * Urbanist, declarada aquí para que el HTML generado ya la traiga: `useFonts` no la escribe en las páginas
 * estáticas. Los nombres son los que usan los estilos (`fuentes` en tema/tokens).
 */
const FUENTES = { Urbanist_500Medium, Urbanist_600SemiBold, Urbanist_700Bold } as unknown as Record<string, string>; // En la web, cada fuente importada es su URL pública.
const CSS_FUENTES = Object.entries(FUENTES)
  .map(([nombre, url]) => `@font-face{font-family:${nombre};src:url(${url}) format("truetype");font-display:swap}`)
  .join('');

/**
 * HTML raíz de cada página de la web. Las páginas se generan al construir (`web.output: "static"`), así
 * que buscadores y vistas previas (WhatsApp, redes) ven el texto, el título y la imagen sin ejecutar
 * JavaScript. Título, descripción y enlace canónico los pone cada página pública con `MetaPagina`
 * (`componentes/web/metadatos.tsx`); aquí va lo que es igual en todas.
 */
export default function Raiz({ children }: PropsWithChildren) {
  // Lo que Expo añade a cada página: estilos de react-native-web, favicon, CSS y los scripts de la app.
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } = useServerDocumentContext();
  return (
    <html lang="es" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content="#4567F5" />
        <meta property="og:site_name" content="Sanu" />
        <meta property="og:type" content="website" />
        <meta property="og:locale" content="es_VE" />
        <meta property="og:image" content={IMAGEN_SITIO} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="Sanu: profesionales de salud en el mapa, con ruta y cita" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content={IMAGEN_SITIO} />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="apple-touch-icon" href="/icono-192.png" />
        <ScrollViewStyleReset />
        {Object.values(FUENTES).map((url) => (
          <link key={url} rel="preload" href={url} as="font" type="font/ttf" crossOrigin="anonymous" />
        ))}
        <style dangerouslySetInnerHTML={{ __html: CSS_FUENTES }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
