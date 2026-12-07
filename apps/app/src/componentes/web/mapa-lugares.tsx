import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, Map as MapaMaplibre, Marker, Popup } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import { useEffect, useRef, useState } from 'react';
import type { Lugar, TipoLugar } from '@/datos/lugares';
import { colores, fuentes } from '@/tema/tokens';

/**
 * Mapa de la web con MapLibre. Mientras llega el mapa de Venezuela servido desde nuestro VPS
 * (prueba técnica 2, docs/proyecto.md 9.4), usa el estilo público de OpenFreeMap: no pide clave
 * ni recibe datos de la persona, solo las teselas de la zona que se está viendo.
 * Se puede cambiar con EXPO_PUBLIC_ESTILO_MAPA.
 */
const ESTILO = process.env.EXPO_PUBLIC_ESTILO_MAPA || 'https://tiles.openfreemap.org/styles/positron';
const VENEZUELA = { centro: [-66.4, 7.6] as [number, number], zoom: 5.1 };

/**
 * Colores por tipo de lugar en el mapa: cuatro tonos bien separados (azul, bermellón, verde y ámbar,
 * de la paleta de Okabe e Ito, pensada para que también se distingan con daltonismo) y de claridad
 * distinta, para que un punto pequeño se reconozca de un vistazo.
 */
export const COLOR_TIPO: Record<TipoLugar, string> = {
  consultorio: '#0072B2',
  clinica: '#D55E00',
  farmacia: '#009E73',
  laboratorio: '#E69F00',
};

/** Los mismos tonos, más oscuros, para textos e iconos sobre blanco (contraste de 4,5:1 o más). */
export const TINTA_TIPO: Record<TipoLugar, string> = {
  consultorio: '#005A8C',
  clinica: '#B04A00',
  farmacia: '#007A59',
  laboratorio: '#8A5A00',
};

const reducido = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function geojson(lugares: Lugar[]): FeatureCollection<Point> {
  return {
    type: 'FeatureCollection',
    features: lugares.map((l) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [l.lng, l.lat] },
      properties: { clave: l.clave, tipo: l.tipo, titulo: l.titulo },
    })),
  };
}

/** El alfiler del lugar elegido: el mismo de la ilustración del acceso, con la cruz. */
function elementoAlfiler(color: string) {
  const el = document.createElement('div');
  el.className = 'ml-alfiler';
  el.innerHTML = `<svg width="40" height="50" viewBox="-20 -48 40 50" aria-hidden="true">
    <path d="M0 0 C-5 -9 -17 -17 -17 -31 A17 17 0 1 1 17 -31 C17 -17 5 -9 0 0Z" fill="${color}" stroke="#fff" stroke-width="3"/>
    <rect x="-2.6" y="-39" width="5.2" height="16" rx="1.6" fill="#fff"/>
    <rect x="-8" y="-33.6" width="16" height="5.2" rx="1.6" fill="#fff"/>
  </svg>`;
  return el;
}

export function MapaLugares({
  lugares,
  seleccionado,
  resaltado,
  onSeleccionar,
}: {
  lugares: Lugar[];
  seleccionado: string | null;
  resaltado: string | null;
  onSeleccionar: (clave: string | null) => void;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaMaplibre | null>(null);
  const alfiler = useRef<Marker | null>(null);
  const globo = useRef<Popup | null>(null);
  const lib = useRef<typeof import('maplibre-gl') | null>(null);
  const alSeleccionar = useRef(onSeleccionar);
  const datos = useRef(lugares);
  const [listo, setListo] = useState(false);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    alSeleccionar.current = onSeleccionar;
    datos.current = lugares;
  });

  // Crear el mapa una sola vez; la librería se carga aparte para no pesar en el resto de la web.
  useEffect(() => {
    let cancelado = false;
    void import('maplibre-gl').then((m) => {
      const maplibregl = (m as unknown as { default?: typeof m }).default ?? m;
      if (cancelado || !contenedor.current) return;
      lib.current = maplibregl;
      const mapaNuevo = new maplibregl.Map({
        container: contenedor.current,
        style: ESTILO,
        center: VENEZUELA.centro,
        zoom: VENEZUELA.zoom,
        attributionControl: { compact: true },
        cooperativeGestures: false,
      });
      mapa.current = mapaNuevo;
      mapaNuevo.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
      // «Dónde estoy»: la ubicación se queda en el navegador, no se envía a nuestra API.
      mapaNuevo.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: false } }), 'bottom-right');

      mapaNuevo.on('error', (e) => {
        if (!mapaNuevo.isStyleLoaded() && String(e.error?.message ?? '').length) setFallo(true);
      });

      mapaNuevo.on('load', () => {
        mapaNuevo.addSource('lugares', {
          type: 'geojson',
          data: geojson(datos.current),
          cluster: true,
          clusterRadius: 46,
          clusterMaxZoom: 13,
        });
        mapaNuevo.addSource('foco', { type: 'geojson', data: geojson([]) });

        mapaNuevo.addLayer({
          id: 'grupos',
          type: 'circle',
          source: 'lugares',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': colores.tinta,
            'circle-radius': ['step', ['get', 'point_count'], 17, 10, 21, 40, 26],
            'circle-stroke-width': 4,
            'circle-stroke-color': colores.agua,
            'circle-stroke-opacity': 0.55,
          },
        });
        mapaNuevo.addLayer({
          id: 'grupos-numero',
          type: 'symbol',
          source: 'lugares',
          filter: ['has', 'point_count'],
          layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13 },
          paint: { 'text-color': '#ffffff' },
        });
        mapaNuevo.addLayer({
          id: 'foco-halo',
          type: 'circle',
          source: 'foco',
          paint: { 'circle-radius': 17, 'circle-color': colores.agua, 'circle-opacity': 0.45 },
        });
        mapaNuevo.addLayer({
          id: 'puntos',
          type: 'circle',
          source: 'lugares',
          filter: ['!', ['has', 'point_count']],
          paint: {
            'circle-color': [
              'match',
              ['get', 'tipo'],
              'clinica',
              COLOR_TIPO.clinica,
              'farmacia',
              COLOR_TIPO.farmacia,
              'laboratorio',
              COLOR_TIPO.laboratorio,
              COLOR_TIPO.consultorio,
            ],
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 6, 14, 9],
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#ffffff',
          },
        });

        mapaNuevo.on('click', 'grupos', (e) => {
          const grupo = e.features?.[0];
          if (!grupo) return;
          const fuente = mapaNuevo.getSource('lugares') as GeoJSONSource;
          void fuente.getClusterExpansionZoom(grupo.properties.cluster_id as number).then((zoom) => {
            mapaNuevo.easeTo({
              center: (grupo.geometry as Point).coordinates as [number, number],
              zoom,
              duration: reducido() ? 0 : 600,
            });
          });
        });
        mapaNuevo.on('click', 'puntos', (e) => {
          const clave = e.features?.[0]?.properties.clave as string | undefined;
          if (clave) alSeleccionar.current(clave);
        });
        for (const capa of ['grupos', 'puntos']) {
          mapaNuevo.on('mouseenter', capa, () => (mapaNuevo.getCanvas().style.cursor = 'pointer'));
          mapaNuevo.on('mouseleave', capa, () => (mapaNuevo.getCanvas().style.cursor = ''));
        }
        setListo(true);
      });
    });
    return () => {
      cancelado = true;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  // Datos nuevos (filtros): se cambian los puntos y se encuadran.
  useEffect(() => {
    const m = mapa.current;
    const ml = lib.current;
    if (!listo || !m || !ml) return;
    (m.getSource('lugares') as GeoJSONSource).setData(geojson(lugares));
    if (lugares.length === 0) return;
    const caja = new ml.LngLatBounds();
    for (const l of lugares) caja.extend([l.lng, l.lat]);
    m.fitBounds(caja, { padding: 70, maxZoom: 13, duration: reducido() ? 0 : 700 });
  }, [listo, lugares]);

  // El que señala la lista con el ratón: un halo.
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m) return;
    const lugar = lugares.find((l) => l.clave === resaltado);
    (m.getSource('foco') as GeoJSONSource).setData(geojson(lugar ? [lugar] : []));
  }, [listo, resaltado, lugares]);

  // El elegido: alfiler con cruz, globo con el nombre y vuelo hasta él.
  useEffect(() => {
    const m = mapa.current;
    const ml = lib.current;
    if (!listo || !m || !ml) return;
    alfiler.current?.remove();
    globo.current?.remove();
    const lugar = lugares.find((l) => l.clave === seleccionado);
    if (!lugar) return;
    alfiler.current = new ml.Marker({ element: elementoAlfiler(COLOR_TIPO[lugar.tipo]), anchor: 'bottom' })
      .setLngLat([lugar.lng, lugar.lat])
      .addTo(m);
    const texto = document.createElement('div');
    texto.className = 'ml-globo-texto';
    texto.textContent = lugar.sede ? `${lugar.titulo} · ${lugar.sede}` : lugar.titulo;
    globo.current = new ml.Popup({ closeButton: false, closeOnClick: false, offset: 52, className: 'ml-globo' })
      .setLngLat([lugar.lng, lugar.lat])
      .setDOMContent(texto)
      .addTo(m);
    m.flyTo({
      center: [lugar.lng, lugar.lat],
      zoom: Math.max(m.getZoom(), 13),
      duration: reducido() ? 0 : 900,
      essential: false,
    });
  }, [listo, seleccionado, lugares]);

  return (
    <div className="ml-marco">
      <style>{CSS}</style>
      <div ref={contenedor} className="ml-mapa" role="region" aria-label="Mapa de los lugares" />
      {fallo ? (
        <div className="ml-aviso" role="status">
          No pudimos cargar el mapa. La lista sigue funcionando y «Cómo llegar» abre la ruta en tu app de mapas.
        </div>
      ) : null}
      <div className="ml-leyenda" aria-hidden="true">
        {(
          [
            ['consultorio', 'Consultorio'],
            ['clinica', 'Clínica'],
            ['farmacia', 'Farmacia'],
            ['laboratorio', 'Laboratorio'],
          ] as const
        ).map(([tipo, texto]) => (
          <span key={tipo}>
            <i style={{ background: COLOR_TIPO[tipo] }} />
            {texto}
          </span>
        ))}
      </div>
    </div>
  );
}

const CSS = `
.ml-marco { position: relative; width: 100%; height: 100%; border-radius: 26px; overflow: hidden; background: ${colores.superficie2}; border: 1px solid ${colores.linea}; }
.ml-mapa { position: absolute; inset: 0; }
.ml-mapa .maplibregl-ctrl-group { border-radius: 14px; overflow: hidden; box-shadow: 0 6px 18px rgba(14,42,71,0.14); }
.ml-mapa .maplibregl-ctrl-group button { width: 36px; height: 36px; }
.ml-alfiler { filter: drop-shadow(0 6px 10px rgba(14,42,71,0.3)); }
.ml-alfiler svg { display: block; animation: ml-caer 520ms cubic-bezier(0.34, 1.56, 0.64, 1); }
.ml-globo .maplibregl-popup-content { border-radius: 999px; padding: 8px 14px; box-shadow: 0 10px 26px rgba(14,42,71,0.18); }
.ml-globo .maplibregl-popup-tip { display: none; }
.ml-globo-texto { font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta}; white-space: nowrap; max-width: 280px; overflow: hidden; text-overflow: ellipsis; }
.ml-leyenda { position: absolute; left: 14px; top: 14px; display: flex; gap: 12px; flex-wrap: wrap; padding: 8px 14px; border-radius: 999px;
  background: rgba(255,255,255,0.92); box-shadow: 0 6px 18px rgba(14,42,71,0.12); font-family: ${fuentes.media}; font-size: 12px; color: ${colores.tinta2}; }
.ml-leyenda span { display: inline-flex; align-items: center; gap: 6px; }
.ml-leyenda i { width: 10px; height: 10px; border-radius: 5px; border: 2px solid #fff; box-shadow: 0 0 0 1px rgba(0,0,0,0.08); }
.ml-aviso { position: absolute; inset: auto 16px 16px 16px; padding: 12px 16px; border-radius: 14px; background: #fff; color: ${colores.tinta2};
  font-family: ${fuentes.media}; font-size: 14px; box-shadow: 0 6px 18px rgba(14,42,71,0.12); }
@keyframes ml-caer { from { opacity: 0; transform: translateY(-18px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .ml-alfiler svg { animation: none; } }
`;
