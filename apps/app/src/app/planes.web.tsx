import { router, useLocalSearchParams } from 'expo-router';
import { ArrowRight, MessageCircle } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { abrirAsistente } from '@/componentes/web/asistente/asistente';
import { MenuPortada, type SeccionPortada } from '@/componentes/web/menu-portada';
import { CSS_PAGINA, Encabezado, PiePagina } from '@/componentes/web/pagina-interna';
import type { TipoProfesional } from '@/componentes/web/para-profesionales';
import { Comparativa, CSS_PLANES, SelectorArea, TarjetasPlanes } from '@/componentes/web/planes/planes';
import { AREAS, esTipoProfesional } from '@/componentes/web/profesionales/contenido';
import { TitularMascara } from '@/componentes/web/profesionales/titular-mascara';
import { useSesion } from '@/sesion/sesion';
import { colores } from '@/tema/tokens';

/**
 * Página de planes (solo web): eliges tu área (médicos, clínicas, farmacias o laboratorios) y ves
 * sus tres planes y la comparativa completa. El área se puede abrir directamente con `?area=`.
 */
export default function PaginaPlanes() {
  const { area: areaInicial } = useLocalSearchParams<{ area?: string }>();
  const { width } = useWindowDimensions();
  const { token } = useSesion();
  const [desplazado, setDesplazado] = useState(false);
  const [area, setArea] = useState<TipoProfesional>(esTipoProfesional(areaInicial) ? areaInicial : 'medico');

  const estrecho = width < 768;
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
        <style>{CSS_PAGINA + CSS_PLANES}</style>

        {/* Portada: titular y selector del área */}
        <section className="ap-columna" style={{ paddingTop: estrecho ? 40 : 72 }}>
          <div className="ap-centrado">
            <div style={{ maxWidth: 900 }}>
              <TitularMascara
                texto="Un plan para cada forma de atender"
                destacado="cada forma de atender"
                tamano={estrecho ? 40 : width < 1180 ? 56 : 68}
              />
            </div>
            <p className="ap-entradilla" style={{ maxWidth: 620 }}>
              Elige tu área y compara lo que incluye cada plan. Los precios se muestran en dólares y en bolívares a la tasa
              del BCV.
            </p>
            <div style={{ width: '100%', display: 'flex', justifyContent: 'center', marginTop: 8 }}>
              <SelectorArea actual={area} estrecho={width < 640} onCambiar={setArea} />
            </div>
          </div>
        </section>

        {/* Los tres planes del área */}
        <section className="ap-columna" aria-label={`Planes para ${AREAS[area].nombre.toLowerCase()}`} style={{ marginTop: estrecho ? 32 : 48 }}>
          <TarjetasPlanes actual={area} columnas={width >= 1024 ? 3 : 1} />
        </section>

        {/* Comparativa */}
        <section className="ap-columna ap-seccion" aria-labelledby="pl-comparativa">
          <Encabezado
            id="pl-comparativa"
            titulo="Compara los planes"
            texto={`Todo lo que incluye cada plan para ${AREAS[area].nombre.toLowerCase()}.`}
          />
          <Comparativa actual={area} estrecho={estrecho} />
        </section>

        {/* Ayuda para elegir */}
        <section
          className="ap-columna ap-seccion ap-oscuro"
          aria-labelledby="pl-ayuda"
          style={{ padding: estrecho ? 28 : 48, flexDirection: estrecho ? 'column' : 'row', alignItems: estrecho ? 'flex-start' : 'center', justifyContent: 'space-between' }}>
          <Encabezado
            id="pl-ayuda"
            oscuro
            titulo="¿No sabes cuál elegir?"
            texto="Cuéntale al asistente cómo atiendes y te ayudamos a elegir el plan que te conviene."
          />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="ap-boton pl-boton-claro" style={{ border: 0 }} onClick={() => abrirAsistente('profesional')}>
              <MessageCircle size={18} color={colores.tinta} strokeWidth={2.2} />
              Hablar con el asistente
            </button>
            <button
              type="button"
              className="ap-boton pl-ver-area"
              onClick={() => router.push({ pathname: '/profesionales/[tipo]', params: { tipo: area } })}>
              Ver la página de {AREAS[area].nombre.toLowerCase()}
              <ArrowRight size={18} color={colores.sobreTinta} strokeWidth={2.2} />
            </button>
          </div>
        </section>

        <PiePagina />
      </main>
    </ScrollView>
  );
}
