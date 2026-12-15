import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, Map as MapaMaplibre, Marker } from 'maplibre-gl';
import type { Feature, Polygon } from 'geojson';
import { LocateFixed } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { colores, fuentes } from '@/tema/tokens';
import { ESTILO, PLANO, pintarPlano } from './plano-mapa';

const VENEZUELA = { centro: [-66.4, 7.6] as [number, number], zoom: 5.1 };

export interface Punto {
  lat: number;
  lng: number;
}

/** Zoom con el que una zona de `radioKm` cabe entera en un mapa de unos 300 px. */
const zoomPara = (radioKm: number) => Math.max(7, Math.min(13, 12.6 - Math.log2(radioKm)));

/** Círculo de `radioKm` alrededor de `centro`, como polígono (64 lados) para pintarlo en el mapa. */
function circulo(centro: Punto, radioKm: number): Feature<Polygon> {
  const lados = 64;
  const dLat = radioKm / 110.574;
  const dLng = radioKm / (111.32 * Math.cos((centro.lat * Math.PI) / 180));
  const anillo = Array.from({ length: lados + 1 }, (_, i) => {
    const a = (i / lados) * 2 * Math.PI;
    return [centro.lng + dLng * Math.cos(a), centro.lat + dLat * Math.sin(a)];
  });
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [anillo] }, properties: {} };
}

/**
 * Elegir un punto en el mapa (solo web): la chincheta se mueve tocando el mapa o arrastrándola, y
 * «Usar mi ubicación» la pone donde está la persona (la ubicación se queda en el navegador hasta
 * que se guarda). Con `radioKm` pinta además la zona de cobertura alrededor del punto; con `zona`,
 * una zona fija (la del profesional, para que el paciente vea hasta dónde llega) y el mapa empieza en ella.
 */
export function SelectorUbicacion({
  valor,
  onCambiar,
  radioKm,
  zona,
  alto = 280,
}: {
  valor: Punto | null;
  onCambiar: (p: Punto) => void;
  radioKm?: number;
  zona?: { centro: Punto; radioKm: number } | null;
  alto?: number;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaMaplibre | null>(null);
  const chincheta = useRef<Marker | null>(null);
  const alCambiar = useRef(onCambiar);
  const inicial = useRef(valor ?? zona?.centro ?? null);
  const zonaFija = useRef(zona ?? null);
  const hayValor = useRef(valor !== null);
  const [listo, setListo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    alCambiar.current = onCambiar;
  });

  useEffect(() => {
    let cancelado = false;
    void import('maplibre-gl').then((m) => {
      const maplibregl = (m as unknown as { default?: typeof m }).default ?? m;
      if (cancelado || !contenedor.current) return;
      const p = inicial.current;
      const nuevo = new maplibregl.Map({
        container: contenedor.current,
        style: ESTILO,
        center: p ? [p.lng, p.lat] : VENEZUELA.centro,
        zoom: hayValor.current ? 13 : zonaFija.current ? zoomPara(zonaFija.current.radioKm) : VENEZUELA.zoom,
        attributionControl: { compact: true },
      });
      mapa.current = nuevo;
      nuevo.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
      const marca = new maplibregl.Marker({ color: colores.relleno, draggable: true });
      if (hayValor.current && p) marca.setLngLat([p.lng, p.lat]).addTo(nuevo);
      marca.on('dragend', () => {
        const { lng, lat } = marca.getLngLat();
        alCambiar.current({ lat, lng });
      });
      chincheta.current = marca;
      nuevo.on('click', (e) => {
        marca.setLngLat(e.lngLat).addTo(nuevo);
        alCambiar.current({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      });
      nuevo.on('load', () => {
        // El mismo plano que el directorio, pero con los nombres de las calles para ubicarse.
        pintarPlano(nuevo, { calles: true });
        const fija = zonaFija.current;
        nuevo.addSource('zona', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: fija ? [circulo(fija.centro, fija.radioKm)] : [] },
        });
        nuevo.addLayer({ id: 'zona-relleno', type: 'fill', source: 'zona', paint: { 'fill-color': colores.agua, 'fill-opacity': 0.18 } });
        nuevo.addLayer({
          id: 'zona-borde',
          type: 'line',
          source: 'zona',
          paint: { 'line-color': colores.aguaTexto, 'line-width': 2, 'line-dasharray': [2, 2] },
        });
        setListo(true);
      });
    });
    return () => {
      cancelado = true;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  // La chincheta y la zona siguen al valor (por ejemplo, al usar «Usar mi ubicación»).
  useEffect(() => {
    const m = mapa.current;
    if (!m || !valor) return;
    chincheta.current?.setLngLat([valor.lng, valor.lat]).addTo(m);
    if (!listo || zonaFija.current) return;
    const fuente = m.getSource('zona') as GeoJSONSource | undefined;
    fuente?.setData({ type: 'FeatureCollection', features: radioKm ? [circulo(valor, radioKm)] : [] });
  }, [valor, radioKm, listo]);

  const usarMiUbicacion = () => {
    setAviso(null);
    if (!navigator.geolocation) {
      setAviso('Este navegador no puede darnos tu ubicación. Toca el mapa para marcarla.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        onCambiar(p);
        mapa.current?.flyTo({ center: [p.lng, p.lat], zoom: radioKm && radioKm > 10 ? 10 : 14 });
      },
      () => setAviso('No pudimos obtener tu ubicación. Toca el mapa para marcarla.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div
        ref={contenedor}
        role="application"
        aria-label="Mapa: toca para poner la chincheta"
        style={{ height: alto, borderRadius: 16, overflow: 'hidden', border: `1px solid ${colores.linea}`, background: PLANO.tierra }}
      />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button type="button" onClick={usarMiUbicacion} style={estiloBoton}>
          <LocateFixed size={16} color={colores.tinta} strokeWidth={2.2} />
          Usar mi ubicación
        </button>
        <span style={{ fontFamily: fuentes.media, fontSize: 13, color: colores.tenue }}>
          {valor ? 'Puedes arrastrar la chincheta para afinar.' : 'Toca el mapa para poner la chincheta.'}
        </span>
      </div>
      {aviso ? (
        <p role="alert" style={{ margin: 0, fontFamily: fuentes.media, fontSize: 13, color: colores.error }}>
          {aviso}
        </p>
      ) : null}
    </div>
  );
}

const estiloBoton = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  minHeight: 40,
  padding: '0 14px',
  borderRadius: 999,
  border: `1px solid ${colores.linea}`,
  background: colores.superficie,
  fontFamily: fuentes.semi,
  fontSize: 14,
  color: colores.tinta,
  cursor: 'pointer',
} as const;
