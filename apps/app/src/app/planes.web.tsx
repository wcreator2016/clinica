import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { MenuPortada, type SeccionPortada } from '@/componentes/web/menu-portada';
import { CSS_PAGINA, Encabezado, PiePagina } from '@/componentes/web/pagina-interna';
import type { TipoArea } from '@/componentes/web/para-profesionales';
import { AyudaPlanes } from '@/componentes/web/planes/ayuda-planes';
import { Comparativa, CSS_PLANES, PlanesPorLlegar, SelectorArea, TarjetasPlanes } from '@/componentes/web/planes/planes';
import { AREAS, esTipoArea, esTipoProfesional } from '@/componentes/web/profesionales/contenido';
import { TitularMascara } from '@/componentes/web/profesionales/titular-mascara';
import { useTextoPrecios } from '@/datos/tasa';
import { useSesion } from '@/sesion/sesion';
import { colores } from '@/tema/tokens';
import { MetaPagina } from '@/componentes/web/metadatos';
import { useVentana } from '@/componentes/web/use-ventana';

/**
 * Página de planes (solo web): eliges tu área y ves sus tres planes y la comparativa completa. Traslados
 * y Técnica todavía no tienen planes: su pestaña lo dice y lleva al registro, que ya está abierto. El área se puede abrir directamente con `?area=`.
 */
export default function PaginaPlanes() {
  const { area: areaInicial } = useLocalSearchParams<{ area?: string }>();
  const { width } = useVentana();
  const { token } = useSesion();
  const [desplazado, setDesplazado] = useState(false);
  const [area, setArea] = useState<TipoArea>(esTipoArea(areaInicial) ? areaInicial : 'medico');
  const conPlanes = esTipoProfesional(area) ? area : null;
  const textoPrecios = useTextoPrecios();

  const estrecho = width < 768;
  const margen = estrecho ? 16 : 32;
  const aPortada = (s: SeccionPortada) => router.push({ pathname: '/', params: { seccion: s } });

  return (
    <>
      <MetaPagina
        titulo="Planes de Sanu para profesionales y negocios de salud"
        descripcion="Compara los planes de Sanu Pro, Sanu Clínica, Sanu Farma y Sanu Lab, y conoce Sanu Traslados y Sanu Técnica."
        ruta="/planes"
      />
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
                {textoPrecios(
                  'Elige tu área y compara lo que incluye cada plan. Los precios se muestran en dólares y en bolívares a la tasa del BCV.',
                )}
              </p>
              <div style={{ width: '100%', display: 'flex', justifyContent: 'center', marginTop: 8 }}>
                <SelectorArea actual={area} estrecho={width < 640} columnas={width >= 1140 ? 6 : 3} onCambiar={setArea} />
              </div>
            </div>
          </section>

          {conPlanes === null ? (
            <section className="ap-columna" aria-label={`Sanu ${AREAS[area].nombre}`} style={{ marginTop: estrecho ? 32 : 48 }}>
              <PlanesPorLlegar
                area={area === 'tecnica' ? 'tecnica' : 'traslados'}
                onRegistrar={() => router.push({ pathname: '/registro-negocio', params: { tipo: area } })}
                onVer={() => router.push({ pathname: '/profesionales/[tipo]', params: { tipo: area } })}
              />
            </section>
          ) : (
            <>
          {/* Los tres planes del área */}
          <section className="ap-columna" aria-label={`Planes para ${AREAS[area].nombre.toLowerCase()}`} style={{ marginTop: estrecho ? 32 : 48 }}>
            <TarjetasPlanes actual={conPlanes} columnas={width >= 1024 ? 3 : 1} />
          </section>

          {/* Comparativa */}
          <section className="ap-columna ap-seccion" aria-labelledby="pl-comparativa">
            <Encabezado
              id="pl-comparativa"
              titulo="Compara los planes"
              texto={`Todo lo que incluye cada plan para ${AREAS[area].nombre.toLowerCase()}.`}
            />
            <Comparativa actual={conPlanes} estrecho={estrecho} />
          </section>

          {/* Ayuda para elegir */}
          <AyudaPlanes area={conPlanes} estrecho={estrecho} />
            </>
          )}

          <PiePagina />
        </main>
      </ScrollView>
    </>
  );
}
