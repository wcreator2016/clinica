import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ArrowRight, ChevronDown, Plus, Search, Send } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { MenuPortada, type SeccionPortada } from '@/componentes/web/menu-portada';
import { VistaPrevia } from '@/componentes/web/para-profesionales';
import { AREAS, esTipoProfesional, ORDEN_AREAS } from '@/componentes/web/profesionales/contenido';
import { FormularioSolicitud } from '@/componentes/web/profesionales/formulario-solicitud';
import { TitularMascara } from '@/componentes/web/profesionales/titular-mascara';
import { useSesion } from '@/sesion/sesion';
import { colores, fuentes, lavados } from '@/tema/tokens';

/**
 * Página de cada área profesional (solo web): médicos, clínicas, farmacias y laboratorios.
 * Amplía lo que la portada resume; los precios van aparte, en la página de planes.
 */
export default function PaginaProfesional() {
  const { tipo } = useLocalSearchParams<{ tipo: string }>();
  const { width } = useWindowDimensions();
  const { token } = useSesion();
  const [desplazado, setDesplazado] = useState(false);

  if (!esTipoProfesional(tipo)) return <Redirect href="/" />;
  const area = AREAS[tipo];
  const Icono = area.icono;

  const estrecho = width < 768;
  const columnas = width >= 980;
  const margen = estrecho ? 16 : 32;

  const reducido = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const irA = (id: string) =>
    document.getElementById(id)?.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth', block: 'start' });
  const aPortada = (s: SeccionPortada) => router.push({ pathname: '/', params: { seccion: s } });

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
        <MenuPortada ancho={width} desplazado={desplazado} conSesion={Boolean(token)} onSeccion={aPortada} />
      </View>

      <main className="ap" style={{ padding: `0 ${margen}px` }}>
        <style>{CSS_AREA}</style>

        {/* Miga de pan */}
        <nav aria-label="Ruta" className="ap-columna ap-miga">
          <button type="button" className="ap-enlace" onClick={() => aPortada('profesionales')}>
            Para profesionales
          </button>
          <span aria-hidden>/</span>
          <span aria-current="page">{area.nombre}</span>
        </nav>

        {/* Portada del área */}
        <section
          className="ap-columna"
          style={{
            display: 'grid',
            gridTemplateColumns: columnas ? '1.15fr 0.85fr' : '1fr',
            gap: columnas ? 56 : 32,
            alignItems: 'center',
            paddingTop: estrecho ? 20 : 36,
          }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22, minWidth: 0 }}>
            <span className="ap-etiqueta">
              <span className="ap-icono-mini" style={{ background: lavados[area.lavado] }}>
                <Icono size={16} color={colores.tinta} strokeWidth={2.2} />
              </span>
              {area.etiqueta}
            </span>
            <TitularMascara texto={area.titular} destacado={area.destacado} tamano={estrecho ? 38 : width < 1180 ? 52 : 62} />
            <p className="ap-entradilla">{area.entradilla}</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="ap-boton ap-primario" onClick={() => irA('solicitud')}>
                <Send size={18} color={colores.sobreTinta} strokeWidth={2.2} />
                Solicitar información
              </button>
              <button type="button" className="ap-boton ap-secundario" onClick={() => router.push('/buscar')}>
                <Search size={18} color={colores.tinta} strokeWidth={2.2} />
                Ver el directorio
              </button>
            </div>
          </div>
          <div className="ap-muestra" style={{ padding: estrecho ? 20 : 28 }}>
            <VistaPrevia tipo={tipo} />
          </div>
        </section>

        {/* Beneficios */}
        <section className="ap-columna ap-seccion" aria-labelledby="ap-beneficios">
          <Encabezado id="ap-beneficios" titulo="Lo que incluye" texto={area.resumen} />
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${width >= 1024 ? 3 : width >= 640 ? 2 : 1}, minmax(0, 1fr))`,
              gap: 16,
            }}>
            {area.beneficios.map(({ icono: IconoB, titulo, texto }) => (
              <article key={titulo} className="ap-tarjeta">
                <span className="ap-icono">
                  <IconoB size={22} color={colores.aguaTexto} strokeWidth={2} />
                </span>
                <h3 className="ap-h3">{titulo}</h3>
                <p className="ap-texto">{texto}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Cómo empezar */}
        <section
          className="ap-columna ap-seccion ap-oscuro"
          aria-labelledby="ap-pasos"
          style={{ padding: estrecho ? 24 : 48 }}>
          <Encabezado id="ap-pasos" oscuro titulo="Cómo empezar" texto="Cuatro pasos, y te acompañamos en cada uno." />
          <ol
            className="ap-pasos"
            style={{ gridTemplateColumns: `repeat(${width >= 1024 ? 4 : width >= 640 ? 2 : 1}, minmax(0, 1fr))` }}>
            {area.pasos.map((p, i) => (
              <li key={p.titulo} className="ap-paso">
                <span className="ap-numero" aria-hidden>
                  {i + 1}
                </span>
                <h3 className="ap-h3" style={{ color: colores.sobreTinta }}>
                  {p.titulo}
                </h3>
                <p className="ap-texto" style={{ color: colores.sobreTintaSuave }}>
                  {p.texto}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Preguntas frecuentes */}
        <section
          className="ap-columna ap-seccion"
          aria-labelledby="ap-preguntas"
          style={{ display: 'grid', gridTemplateColumns: columnas ? '0.8fr 1.2fr' : '1fr', gap: 32, alignItems: 'start' }}>
          <Encabezado id="ap-preguntas" titulo="Preguntas frecuentes" texto="Si te queda alguna duda, escríbenos en la solicitud." />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {area.preguntas.map((q) => (
              <details key={q.pregunta} className="ap-pregunta">
                <summary>
                  <span>{q.pregunta}</span>
                  <ChevronDown className="ap-flecha" size={20} color={colores.tinta} strokeWidth={2.2} />
                </summary>
                <p className="ap-texto" style={{ margin: 0, padding: '0 20px 18px' }}>
                  {q.respuesta}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* Solicitud */}
        <section
          id="solicitud"
          className="ap-columna ap-seccion"
          aria-labelledby="ap-solicitud"
          style={{ display: 'grid', gridTemplateColumns: columnas ? '0.9fr 1.1fr' : '1fr', gap: 32, alignItems: 'start', scrollMarginTop: 96 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Encabezado
              id="ap-solicitud"
              titulo="Solicita información"
              texto="Déjanos tus datos y te escribimos con los siguientes pasos y los precios. Sin compromiso."
            />
            <ul className="ap-lista">
              <li>Te respondemos por correo.</li>
              <li>Verificamos cada perfil antes de publicarlo.</li>
              <li>Usamos tus datos solo para responderte.</li>
            </ul>
          </div>
          <div className="ap-tarjeta" style={{ padding: estrecho ? 20 : 32 }}>
            <FormularioSolicitud area={area} />
          </div>
        </section>

        {/* Otras áreas */}
        <section className="ap-columna ap-seccion" aria-labelledby="ap-otras">
          <h2 id="ap-otras" className="ap-h3" style={{ fontSize: 20 }}>
            Otras áreas
          </h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${width >= 900 ? 3 : 1}, minmax(0, 1fr))`,
              gap: 12,
            }}>
            {ORDEN_AREAS.filter((t) => t !== tipo).map((t) => {
              const otra = AREAS[t];
              const IconoO = otra.icono;
              return (
                <button
                  key={t}
                  type="button"
                  className="ap-otra"
                  onClick={() => router.push({ pathname: '/profesionales/[tipo]', params: { tipo: t } })}>
                  <span className="ap-icono-mini" style={{ background: lavados[otra.lavado], width: 40, height: 40 }}>
                    <IconoO size={20} color={colores.tinta} strokeWidth={2} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <span className="ap-h3" style={{ display: 'block', fontSize: 16 }}>
                      {otra.nombre}
                    </span>
                    <span className="ap-texto" style={{ display: 'block', fontSize: 14, lineHeight: '20px' }}>
                      {otra.resumen}
                    </span>
                  </span>
                  <ArrowRight size={18} color={colores.tinta} strokeWidth={2.2} />
                </button>
              );
            })}
          </div>
        </section>

        {/* Pie */}
        <footer className="ap-columna ap-pie">
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="ap-logo">
              <Plus size={16} color={colores.agua} strokeWidth={3} />
            </span>
            <span className="ap-h3" style={{ fontSize: 17 }}>
              Clinic
            </span>
          </span>
          <span className="ap-texto" style={{ fontSize: 14, color: colores.tenue }}>
            © {new Date().getFullYear()} Clinic · Venezuela
          </span>
        </footer>
      </main>
    </ScrollView>
  );
}

function Encabezado({ id, titulo, texto, oscuro }: { id: string; titulo: string; texto: string; oscuro?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 640 }}>
      <h2 id={id} className="ap-h2" style={{ color: oscuro ? colores.sobreTinta : colores.tinta }}>
        {titulo}
      </h2>
      <p className="ap-texto" style={{ fontSize: 17, color: oscuro ? colores.sobreTintaSuave : colores.tinta2 }}>
        {texto}
      </p>
    </div>
  );
}

const CSS_AREA = `
.ap { display: block; box-sizing: border-box; font-family: ${fuentes.media}; color: ${colores.tinta}; }
.ap *, .ap *::before, .ap *::after { box-sizing: border-box; }
.ap-columna { width: 100%; max-width: 1200px; margin: 0 auto; }
.ap-seccion { margin-top: 96px; display: flex; flex-direction: column; gap: 32px; }
.ap-miga { display: flex; align-items: center; gap: 8px; padding-top: 24px; font-size: 14px; color: ${colores.tenue}; }
.ap-miga [aria-current] { color: ${colores.tinta}; font-family: ${fuentes.semi}; }
.ap-enlace {
  background: none; border: 0; padding: 12px 0; margin: 0; cursor: pointer; font: inherit; color: ${colores.aguaTexto};
  text-decoration: underline; text-underline-offset: 3px;
}
.ap-enlace:focus-visible, .ap-boton:focus-visible, .ap-otra:focus-visible, .ap-pregunta summary:focus-visible {
  outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px;
}
.ap-etiqueta {
  display: inline-flex; align-items: center; gap: 10px; align-self: flex-start; padding: 5px 14px 5px 5px; border-radius: 999px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta};
}
.ap-icono-mini {
  width: 30px; height: 30px; flex-shrink: 0; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
}
.ap-entradilla { margin: 0; max-width: 560px; font-size: 19px; line-height: 30px; color: ${colores.tinta2}; }
.ap-boton {
  display: inline-flex; align-items: center; gap: 10px; min-height: 52px; padding: 0 24px; border-radius: 999px; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 16px;
  transition: background-color 180ms ease, transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
}
.ap-boton:active, .ap-otra:active { transform: scale(0.98); }
.ap-primario { background: ${colores.tinta}; color: ${colores.sobreTinta}; border: 1px solid ${colores.tinta}; }
.ap-primario:hover { background: ${colores.tintaHover}; }
.ap-secundario { background: ${colores.superficie}; color: ${colores.tinta}; border: 1px solid ${colores.lineaFuerte}; }
.ap-secundario:hover { background: ${colores.superficie2}; }
.ap-muestra {
  background: ${colores.superficie}; border-radius: 26px; border: 1px solid ${colores.linea};
  box-shadow: 0 24px 60px -28px rgba(14,42,71,0.35); min-height: 280px; display: flex; flex-direction: column; justify-content: center;
}
.ap-h2 { margin: 0; font-family: ${fuentes.semi}; font-weight: 600; font-size: 34px; line-height: 40px; letter-spacing: -0.4px; }
.ap-h3 { margin: 0; font-family: ${fuentes.semi}; font-weight: 600; font-size: 18px; line-height: 24px; color: ${colores.tinta}; }
.ap-texto { margin: 0; font-size: 16px; line-height: 24px; color: ${colores.tinta2}; }
.ap-tarjeta {
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; border-radius: 20px; padding: 24px;
  display: flex; flex-direction: column; gap: 10px;
}
.ap-icono {
  width: 48px; height: 48px; border-radius: 14px; background: ${colores.aguaSuave};
  display: inline-flex; align-items: center; justify-content: center; margin-bottom: 4px;
}
.ap-oscuro { background: ${colores.tinta}; border-radius: 26px; }
.ap-pasos { list-style: none; margin: 0; padding: 0; display: grid; gap: 16px; }
.ap-paso {
  display: flex; flex-direction: column; gap: 8px; padding: 20px; border-radius: 20px;
  background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1);
}
.ap-numero {
  width: 36px; height: 36px; border-radius: 50%; background: ${colores.agua}; color: ${colores.tinta};
  display: inline-flex; align-items: center; justify-content: center; font-family: ${fuentes.negrita}; font-size: 16px; margin-bottom: 4px;
}
.ap-pregunta { background: ${colores.superficie}; border: 1px solid ${colores.linea}; border-radius: 16px; }
.ap-pregunta summary {
  list-style: none; display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 56px; padding: 14px 20px;
  cursor: pointer; border-radius: 16px; font-family: ${fuentes.semi}; font-size: 17px; color: ${colores.tinta};
}
.ap-pregunta summary::-webkit-details-marker { display: none; }
.ap-flecha { flex-shrink: 0; transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1); }
.ap-pregunta[open] .ap-flecha { transform: rotate(180deg); }
.ap-lista { margin: 0; padding: 0 0 0 20px; display: flex; flex-direction: column; gap: 8px; font-size: 16px; line-height: 24px; color: ${colores.tinta2}; }
.ap-otra {
  display: flex; align-items: center; gap: 14px; width: 100%; min-height: 72px; padding: 14px 18px; cursor: pointer; font: inherit;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; border-radius: 18px;
  transition: border-color 180ms ease, transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
}
.ap-otra:hover { border-color: ${colores.lineaFuerte}; }
.ap-pie {
  display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px;
  margin-top: 96px; padding: 24px 0 48px; border-top: 1px solid ${colores.linea};
}
.ap-logo {
  width: 32px; height: 32px; border-radius: 50%; background: ${colores.tinta}; display: inline-flex; align-items: center; justify-content: center;
}
@media (max-width: 767px) {
  .ap-seccion { margin-top: 64px; }
  .ap-h2 { font-size: 28px; line-height: 34px; }
  .ap-entradilla { font-size: 17px; line-height: 27px; }
}
@media (prefers-reduced-motion: reduce) {
  .ap-boton, .ap-otra, .ap-flecha { transition: none; }
}
`;
