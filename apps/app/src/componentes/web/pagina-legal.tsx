import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { MenuPortada, type SeccionPortada } from '@/componentes/web/menu-portada';
import { CSS_PAGINA, PiePagina } from '@/componentes/web/pagina-interna';
import { useVentana } from '@/componentes/web/use-ventana';
import { ACTUALIZADO, type DocumentoLegal } from '@/datos/legal';
import { useSesion } from '@/sesion/sesion';
import { colores, fuentes } from '@/tema/tokens';

/** Página de texto de la web (términos, privacidad y contacto): menú, una columna de lectura y pie. */
export function PaginaTexto({ titulo, entradilla, children }: { titulo: string; entradilla: string; children: ReactNode }) {
  const { width } = useVentana();
  const { token } = useSesion();
  const [desplazado, setDesplazado] = useState(false);
  const estrecho = width < 768;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colores.fondo }}
      stickyHeaderIndices={[0]}
      scrollEventThrottle={16}
      onScroll={(e) => {
        const abajo = e.nativeEvent.contentOffset.y > 12;
        if (abajo !== desplazado) setDesplazado(abajo);
      }}>
      <View style={{ zIndex: 10 }}>
        <MenuPortada
          ancho={width}
          desplazado={desplazado}
          conSesion={Boolean(token)}
          onSeccion={(s: SeccionPortada) => router.push({ pathname: '/', params: { seccion: s } })}
        />
      </View>
      <main className="ap" style={{ padding: `0 ${estrecho ? 16 : 32}px` }}>
        <style>{CSS_PAGINA + CSS_LEGAL}</style>
        <article className="le" style={{ paddingTop: estrecho ? 36 : 64 }}>
          <h1 className="le-titulo">{titulo}</h1>
          <p className="le-entradilla">{entradilla}</p>
          {children}
        </article>
        <PiePagina />
      </main>
    </ScrollView>
  );
}

export function PaginaLegal({ documento }: { documento: DocumentoLegal }) {
  return (
    <PaginaTexto titulo={documento.titulo} entradilla={documento.entradilla}>
      <p className="le-fecha">Última actualización: {ACTUALIZADO}</p>
      {documento.secciones.map((s) => (
        <section key={s.titulo} className="le-seccion">
          <h2>{s.titulo}</h2>
          {s.parrafos.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {s.lista ? (
            <ul>
              {s.lista.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </PaginaTexto>
  );
}

const CSS_LEGAL = `
.le { width: 100%; max-width: 720px; margin: 0 auto; }
.le-titulo { margin: 0; font-family: ${fuentes.negrita}; font-weight: 700; font-size: clamp(34px, 6vw, 52px); line-height: 1.08; letter-spacing: -1px; text-wrap: balance; }
.le-entradilla { margin: 16px 0 0; font-size: 19px; line-height: 30px; color: ${colores.tinta2}; }
.le-fecha { margin: 14px 0 0; font-size: 14px; color: ${colores.tenue}; }
.le-seccion { margin-top: 40px; }
.le-seccion h2 { margin: 0 0 10px; font-family: ${fuentes.semi}; font-weight: 600; font-size: 23px; line-height: 30px; }
.le-seccion p, .le-seccion li { font-size: 17px; line-height: 28px; color: ${colores.tinta2}; }
.le-seccion p { margin: 0 0 12px; }
.le-seccion ul { margin: 0; padding-left: 22px; display: flex; flex-direction: column; gap: 8px; }
.le-motivos { display: flex; flex-wrap: wrap; gap: 8px; margin: 32px 0 16px; }
.le-motivo {
  min-height: 46px; padding: 0 18px; border-radius: 999px; cursor: pointer; font-family: ${fuentes.semi}; font-size: 15px;
  background: ${colores.superficie}; color: ${colores.tinta}; border: 1px solid ${colores.lineaFuerte};
}
.le-motivo[aria-pressed="true"] { background: ${colores.relleno}; color: ${colores.sobreTinta}; border-color: ${colores.relleno}; }
.le-motivo:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px; }
.le .as-formulario { padding: 24px; border-radius: 24px; gap: 8px; animation: none; }
.le .as-formulario label { font-size: 15px; }
.le .as-motivo { display: none; }
.le .as-mandar { min-height: 52px; font-size: 16px; }
`;
