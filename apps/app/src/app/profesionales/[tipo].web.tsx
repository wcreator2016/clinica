import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ChevronRight, MessageCircle, Search, UserPlus } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { abrirAsistente } from '@/componentes/web/asistente/asistente';
import { MenuPortada, type SeccionPortada } from '@/componentes/web/menu-portada';
import { CSS_PAGINA, Encabezado, PiePagina } from '@/componentes/web/pagina-interna';
import type { TipoArea } from '@/componentes/web/para-profesionales';
import { colorDe } from '@/componentes/web/profesionales/al-entrar';
import { AREAS, esTipoArea, ORDEN_TODAS } from '@/componentes/web/profesionales/contenido';
import { GrillaBeneficios } from '@/componentes/web/profesionales/beneficios';
import { LineaPasos } from '@/componentes/web/profesionales/linea-pasos';
import { OtrasAreas } from '@/componentes/web/profesionales/otras-areas';
import { PreguntasFrecuentes } from '@/componentes/web/profesionales/preguntas';
import { EscenaClinica } from '@/componentes/web/profesionales/escena-clinica';
import { EscenaFarmacia } from '@/componentes/web/profesionales/escena-farmacia';
import { EscenaLaboratorio } from '@/componentes/web/profesionales/escena-laboratorio';
import { EscenaMedico } from '@/componentes/web/profesionales/escena-medico';
import { EscenaTecnica } from '@/componentes/web/profesionales/escena-tecnica';
import { EscenaTraslados } from '@/componentes/web/profesionales/escena-traslados';
import { TitularMascara } from '@/componentes/web/profesionales/titular-mascara';
import { useSesion } from '@/sesion/sesion';
import { colores } from '@/tema/tokens';
import { MetaPagina } from '@/componentes/web/metadatos';
import { useVentana } from '@/componentes/web/use-ventana';

/** Se genera una página por área al construir, para que buscadores y vistas previas vean su texto. */
export function generateStaticParams(): { tipo: string }[] {
  return ORDEN_TODAS.map((tipo) => ({ tipo }));
}

/** La escena animada de la portada de cada área. */
const ESCENAS: Record<TipoArea, (p: { estrecho: boolean }) => ReactNode> = {
  medico: EscenaMedico,
  clinica: EscenaClinica,
  farmacia: EscenaFarmacia,
  laboratorio: EscenaLaboratorio,
  traslados: EscenaTraslados,
  tecnica: EscenaTecnica,
};

/**
 * Página de cada área profesional (solo web): Sanu Pro, Clínica, Farma y Lab, y también Sanu Traslados
 * y Sanu Técnica, que aún no abren (`pronto`): esas se presentan y recogen interesados, sin directorio.
 * Amplía lo que la portada resume; los precios van aparte, en la página de planes.
 */
export default function PaginaProfesional() {
  const { tipo } = useLocalSearchParams<{ tipo: string }>();
  const { width } = useVentana();
  const { token } = useSesion();
  const [desplazado, setDesplazado] = useState(false);

  if (!esTipoArea(tipo)) return <Redirect href="/" />;
  const area = AREAS[tipo];
  const Icono = area.icono;
  const Escena = ESCENAS[tipo];

  const estrecho = width < 768;
  const columnas = width >= 980;
  const margen = estrecho ? 16 : 32;

  const aPortada = (s: SeccionPortada) => router.push({ pathname: '/', params: { seccion: s } });

  return (
    <>
      <MetaPagina titulo={`${area.marca} · ${area.nombre} en Sanu`} descripcion={area.entradilla} ruta={`/profesionales/${tipo}`} />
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
          <style>{CSS_PAGINA}</style>

          {/* Ruta: una pastilla con volver, la sección y el área actual en su color. */}
          <nav aria-label="Ruta" className="ap-columna ap-ruta-fila">
            <ol className="ap-ruta">
              <li>
                <button
                  type="button"
                  className="ap-ruta-volver"
                  aria-label="Volver a Para profesionales"
                  onClick={() => aPortada('profesionales')}>
                  <ArrowLeft size={18} color={colores.tinta} strokeWidth={2.4} />
                </button>
              </li>
              <li>
                <button type="button" className="ap-ruta-enlace" onClick={() => aPortada('profesionales')}>
                  Para profesionales
                </button>
              </li>
              <li aria-hidden className="ap-ruta-separador">
                <ChevronRight size={16} color={colores.lineaFuerte} strokeWidth={2.4} />
              </li>
              <li aria-current="page" className="ap-ruta-actual">
                <span className="ap-icono-mini" style={{ background: colorDe(area.lavado).fondo }}>
                  <Icono size={15} color={colorDe(area.lavado).tono} strokeWidth={2.3} />
                </span>
                {area.marca}
                {area.pronto ? <span className="ap-pronto">Próximamente</span> : null}
              </li>
            </ol>
          </nav>

          {/* Portada del área: titular centrado y debajo la escena animada de su área. */}
          <section className="ap-columna" style={{ paddingTop: estrecho ? 20 : 40 }}>
            <div className="ap-centrado">
              <div style={{ maxWidth: 940 }}>
                <TitularMascara texto={area.titular} destacado={area.destacado} tamano={estrecho ? 40 : width < 1180 ? 60 : 76} />
              </div>
              <p className="ap-entradilla" style={{ maxWidth: 640 }}>
                {area.entradilla}
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                {!area.pronto ? (
                  <button
                    type="button"
                    className="ap-boton ap-primario"
                    onClick={() =>
                      tipo === 'medico' ? router.push('/registro-profesional') : router.push({ pathname: '/registro-negocio', params: { tipo } })
                    }>
                    <UserPlus size={18} color={colores.sobreTinta} strokeWidth={2.2} />
                    Crear mi cuenta
                  </button>
                ) : (
                  <button type="button" className="ap-boton ap-primario" onClick={() => abrirAsistente('profesional')}>
                    <MessageCircle size={18} color={colores.sobreTinta} strokeWidth={2.2} />
                    Reservar mi lugar
                  </button>
                )}
                {tipo === 'traslados' || tipo === 'tecnica' ? (
                  <button
                    type="button"
                    className="ap-boton ap-secundario"
                    onClick={() => router.push({ pathname: '/servicios/nueva', params: { linea: tipo } })}>
                    <Search size={18} color={colores.tinta} strokeWidth={2.2} />
                    {tipo === 'traslados' ? 'Necesito un traslado' : 'Necesito un técnico'}
                  </button>
                ) : !area.pronto ? (
                  <button type="button" className="ap-boton ap-secundario" onClick={() => router.push('/buscar')}>
                    <Search size={18} color={colores.tinta} strokeWidth={2.2} />
                    Ver el directorio
                  </button>
                ) : null}
              </div>
            </div>
            <div style={{ marginTop: estrecho ? 40 : 72 }}>
              <Escena key={tipo} estrecho={width < 1024} />
            </div>
          </section>

          {/* Beneficios */}
          <section className="ap-columna ap-seccion" aria-labelledby="ap-beneficios">
            <Encabezado id="ap-beneficios" titulo="Lo que incluye" texto={area.resumen} />
            <GrillaBeneficios beneficios={area.beneficios} columnas={width >= 1024 ? 3 : width >= 640 ? 2 : 1} />
          </section>

          {/* Cómo empezar */}
          <section
            className="ap-columna ap-seccion ap-destacada"
            aria-labelledby="ap-pasos"
            style={{ padding: estrecho ? 24 : 48 }}>
            <Encabezado
              sobreAzul
              id="ap-pasos"
              titulo="Cómo empezar"
              texto={
                area.pronto
                  ? 'Reserva tu lugar hoy; el resto llega cuando abra, y te acompañamos en cada paso.'
                  : 'Cuatro pasos, y te acompañamos en cada uno.'
              }
            />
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

          <PiePagina />
        </main>
      </ScrollView>
    </>
  );
}
