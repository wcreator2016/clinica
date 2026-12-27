import type { Map as MapaMaplibre } from 'maplibre-gl';
import { porTema } from '@/tema/estilos';
import { colores, ES_NOCHE } from '@/tema/tokens';

/**
 * Estilo base de los mapas de la web (MapLibre). Mientras llega el mapa de Venezuela servido desde nuestro VPS
 * (prueba técnica 2, docs/proyecto.md 9.4), usa el estilo público de OpenFreeMap: no pide clave
 * ni recibe datos de la persona, solo las teselas de la zona que se está viendo.
 * Se puede cambiar con EXPO_PUBLIC_ESTILO_MAPA.
 */
export const ESTILO = process.env.EXPO_PUBLIC_ESTILO_MAPA || 'https://tiles.openfreemap.org/styles/positron';

/**
 * Colores del mapa base: un plano limpio al estilo de una ilustración, con la paleta de Sanu.
 * Tierra casi blanca con un toque azul, agua en azul suave, parques en verde muy claro, calles
 * blancas sin bordes y pocos nombres. Se aplica sobre el estilo de OpenFreeMap al cargarlo.
 */
const PLANO_CLARO = () => ({
  tierra: '#EEF2FB',
  agua: '#D3DEFC',
  verde: '#DCF0E8',
  zona: '#E6EBF7',
  calle: '#FFFFFF',
  borde: '#DCE2F1',
  frontera: colores.aguaBorde,
  estado: '#C9D2EC',
});

/** El mismo plano para la app en oscuro. La web no tiene aspecto oscuro. */
const PLANO_OSCURO: ReturnType<typeof PLANO_CLARO> = {
  tierra: '#12151E',
  agua: '#172B4D',
  verde: '#14271F',
  zona: '#181C27',
  calle: '#2B3243',
  borde: '#1C212D',
  frontera: '#4B5B80',
  estado: '#2E3648',
};
export const PLANO = porTema(() => (ES_NOCHE ? PLANO_OSCURO : PLANO_CLARO()));

/** Capas del estilo base que sobran en un plano limpio: nombres de calles, escudos, vías de tren y otras etiquetas. */
const CAPAS_OCULTAS = /^(highway-name|highway-shield|road_shield|airport|label_other|waterway_line_label|water_name_line_label|railway|aeroway-taxiway|road_pier|road_area_pier|tunnel_)/;

/**
 * Aplica el plano de Sanu sobre el estilo base. Con `calles`, deja los nombres de las calles: en los
 * formularios de dirección hacen falta para ubicarse; en el directorio sobran.
 */
export function pintarPlano(m: MapaMaplibre, { calles = false }: { calles?: boolean } = {}) {
  const pintar = (capa: string, propiedad: string, valor: unknown) => {
    try {
      m.setPaintProperty(capa, propiedad, valor);
    } catch {
      // Si el estilo cambia y falta la capa, el mapa sigue con su color original.
    }
  };
  for (const capa of m.getStyle().layers ?? []) {
    const { id, type } = capa;
    if (CAPAS_OCULTAS.test(id) && !(calles && id.startsWith('highway-name'))) {
      m.setLayoutProperty(id, 'visibility', 'none');
      continue;
    }
    if (type === 'background') pintar(id, 'background-color', PLANO.tierra);
    else if (type === 'fill') {
      if (id === 'water') pintar(id, 'fill-color', PLANO.agua);
      else if (id === 'park') {
        pintar(id, 'fill-color', PLANO.verde);
        pintar(id, 'fill-opacity', 1);
      } else if (id === 'landcover_wood') {
        // Los bosques cubren media Venezuela: apenas se notan de lejos y toman el verde al acercarse.
        pintar(id, 'fill-color', PLANO.verde);
        pintar(id, 'fill-opacity', ['interpolate', ['linear'], ['zoom'], 5, 0.12, 9, 0.35, 12, 0.7]);
      } else {
        pintar(id, 'fill-color', PLANO.zona);
        pintar(id, 'fill-outline-color', PLANO.zona);
      }
    } else if (type === 'line') {
      if (id === 'waterway') pintar(id, 'line-color', PLANO.agua);
      else if (id === 'boundary_2') pintar(id, 'line-color', PLANO.frontera);
      else if (id.startsWith('boundary')) pintar(id, 'line-color', PLANO.estado);
      else if (id.includes('casing')) pintar(id, 'line-color', PLANO.borde);
      else pintar(id, 'line-color', PLANO.calle);
    } else if (type === 'symbol') {
      const tenue = id.startsWith('label_state') || id.startsWith('label_country') || id.startsWith('water_name');
      pintar(id, 'text-color', id.startsWith('water_name') ? colores.aguaTexto : tenue ? colores.tenue : colores.tinta2);
      pintar(id, 'text-halo-color', PLANO.tierra);
      pintar(id, 'text-halo-width', 1.6);
    }
  }
}
