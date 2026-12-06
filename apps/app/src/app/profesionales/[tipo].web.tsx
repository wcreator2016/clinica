import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { MessageCircle, Plus, Search } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { abrirAsistente } from '@/componentes/web/asistente/asistente';
import { MenuPortada, type SeccionPortada } from '@/componentes/web/menu-portada';
import { VistaPrevia } from '@/componentes/web/para-profesionales';
import { AREAS, esTipoProfesional } from '@/componentes/web/profesionales/contenido';
import { GrillaBeneficios } from '@/componentes/web/profesionales/beneficios';
import { LineaPasos } from '@/componentes/web/profesionales/linea-pasos';
import { OtrasAreas } from '@/componentes/web/profesionales/otras-areas';
import { PreguntasFrecuentes } from '@/componentes/web/profesionales/preguntas';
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
              <button type="button" className="ap-boton ap-primario" onClick={() => abrirAsistente('profesional')}>
                <MessageCircle size={18} color={colores.sobreTinta} strokeWidth={2.2} />
                Quiero publicar mi ficha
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
          <GrillaBeneficios beneficios={area.beneficios} columnas={width >= 1024 ? 3 : width >= 640 ? 2 : 1} />
        </section>

        {/* Cómo empezar */}
        <section
          className="ap-columna ap-seccion ap-oscuro"
          aria-labelledby="ap-pasos"
          style={{ padding: estrecho ? 24 : 48 }}>
          <Encabezado id="ap-pasos" oscuro titulo="Cómo empezar" texto="Cuatro pasos, y te acompañamos en cada uno." />
          <LineaPasos pasos={area.pasos} columnas={width >= 1024 ? 4 : width >= 640 ? 2 : 1} />
        </section>

        {/* Preguntas frecuentes */}
        <section className="ap-columna ap-seccion" aria-labelledby="ap-preguntas">
          <PreguntasFrecuentes preguntas={area.preguntas} dosColumnas={columnas} />
        </section>

        {/* Otras áreas */}
        <section className="ap-columna ap-seccion" aria-labelledby="ap-otras">
          <h2 id="ap-otras" className="ap-h3" style={{ fontSize: 20 }}>
            Otras áreas
          </h2>
          <OtrasAreas actual={tipo} columnas={width >= 900 ? 3 : 1} />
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
.ap-enlace:focus-visible, .ap-boton:focus-visible {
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
.ap-boton:active { transform: scale(0.98); }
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
.ap-oscuro {
  border-radius: 26px; background:
    radial-gradient(520px 320px at 92% 0%, rgba(142,197,255,0.2), transparent 70%),
    radial-gradient(480px 300px at 0% 100%, rgba(186,164,240,0.16), transparent 70%),
    ${colores.tinta};
}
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
  .ap-boton { transition: none; }
}
`;
