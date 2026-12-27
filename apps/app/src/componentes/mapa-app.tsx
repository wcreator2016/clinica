import {
  Camera,
  type CameraRef,
  GeoJSONSource,
  type GeoJSONSourceRef,
  Images,
  Layer,
  Map as MapaNativo,
} from '@maplibre/maplibre-react-native';
import { type ComponentProps, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Texto } from '@/componentes/base';
import { ESTILO, pintarPlano, PLANO } from '@/componentes/web/plano-mapa';
import type { Lugar, TipoLugar } from '@/datos/lugares';
import type { Punto } from '@/datos/ubicacion';
import { puntosDe, recuadroDe } from '@/datos/mapa-logica';
import { crearEstilos } from '@/tema/estilos';
import { colores, ES_NOCHE } from '@/tema/tokens';

/** Los colores de los servicios de Inicio (`servicios`); los médicos, en el azul de Sanu. Las gotas ya vienen pintadas así. */
export const COLOR_TIPO: Record<TipoLugar, string> = {
  consultorio: '#1650F0',
  clinica: '#CF3019',
  farmacia: '#007E57',
  laboratorio: '#5B36E6',
  imagen: '#A8238A',
};

/** Las gotas con icono del mapa de la web, como imágenes y con los colores de la app; la del elegido va rellena de su color. */
const PINES = {
  'pin-consultorio': require('../../assets/images/mapa/pin-consultorio.png'),
  'pin-clinica': require('../../assets/images/mapa/pin-clinica.png'),
  'pin-farmacia': require('../../assets/images/mapa/pin-farmacia.png'),
  'pin-laboratorio': require('../../assets/images/mapa/pin-laboratorio.png'),
  'pin-imagen': require('../../assets/images/mapa/pin-imagen.png'),
  'pin-consultorio-elegido': require('../../assets/images/mapa/pin-consultorio-elegido.png'),
  'pin-clinica-elegido': require('../../assets/images/mapa/pin-clinica-elegido.png'),
  'pin-farmacia-elegido': require('../../assets/images/mapa/pin-farmacia-elegido.png'),
  'pin-laboratorio-elegido': require('../../assets/images/mapa/pin-laboratorio-elegido.png'),
  'pin-imagen-elegido': require('../../assets/images/mapa/pin-imagen-elegido.png'),
};
/** Se clava por la punta: la imagen deja 4 puntos debajo para la sombra. */
const CLAVADO = { 'icon-anchor': 'bottom', 'icon-offset': [0, 4] as [number, number], 'icon-allow-overlap': true, 'icon-ignore-placement': true } as const;

export type { Punto };

type Estilo = Exclude<ComponentProps<typeof MapaNativo>['mapStyle'], string>;

/** Descarga el mapa base una vez por aspecto y le aplica el plano de Sanu, el mismo de la web, antes de dibujarlo. */
const guardados: Partial<Record<string, Estilo>> = {};
const claveEstilo = (calles: boolean) => `${calles ? 'calles' : 'limpio'}-${ES_NOCHE ? 'oscuro' : 'claro'}`;
async function cargarEstilo(calles: boolean): Promise<Estilo> {
  const clave = claveEstilo(calles);
  const guardado = guardados[clave];
  if (guardado) return guardado;
  const r = await fetch(ESTILO);
  if (!r.ok) throw new Error(`El mapa base respondió ${r.status}`);
  const estilo = (await r.json()) as Estilo;
  const capa = (id: string) => estilo.layers.find((c) => c.id === id) as { paint?: object; layout?: object };
  const comoMapaWeb = {
    getStyle: () => estilo,
    setPaintProperty: (id: string, p: string, v: unknown) => {
      const c = capa(id);
      c.paint = { ...c.paint, [p]: v };
    },
    setLayoutProperty: (id: string, p: string, v: unknown) => {
      const c = capa(id);
      c.layout = { ...c.layout, [p]: v };
    },
  };
  pintarPlano(comoMapaWeb as unknown as Parameters<typeof pintarPlano>[0], { calles });
  guardados[clave] = estilo;
  return estilo;
}

/** El mapa base ya pintado; con `calles`, con sus nombres, para ubicarse al marcar una dirección. */
export function useEstiloMapa(onFallo: () => void, calles = false) {
  const [estilo, setEstilo] = useState<Estilo | null>(guardados[claveEstilo(calles)] ?? null);
  useEffect(() => {
    let vivo = true;
    cargarEstilo(calles).then(
      (e) => vivo && setEstilo(e),
      () => vivo && onFallo(),
    );
    return () => {
      vivo = false;
    };
  }, [onFallo, calles]);
  return estilo;
}

const MARGEN = { top: 200, right: 48, bottom: 60, left: 48 };
/** Venezuela entera, mientras llegan los lugares. */
export const PAIS: [number, number, number, number] = [-73.4, 0.6, -59.8, 12.6];

/**
 * Mapa de lugares de la app. Agrupa los cercanos y, al tocar uno, avisa a la pantalla. La posición de la persona
 * solo se dibuja en el teléfono: no se envía a ningún sitio.
 */
export function MapaApp({
  lugares,
  encuadre = lugares,
  elegido,
  yo,
  ir = null,
  onElegir,
  onFallo,
  abajo = 0,
}: {
  lugares: Lugar[];
  /** Los que se ven al empezar (los de su ciudad); los demás siguen en el mapa. */
  encuadre?: Lugar[];
  elegido: Lugar | null;
  yo: Punto | null;
  /** Lleva el mapa a este punto cada vez que cambia. */
  ir?: Punto | null;
  onElegir: (clave: string | null) => void;
  /** No se pudo cargar el mapa base (sin conexión, por ejemplo). */
  onFallo: () => void;
  /** Alto de la barra de abajo: los créditos quedan por encima. */
  abajo?: number;
}) {
  const estilo = useEstiloMapa(onFallo);
  const [listo, setListo] = useState(false);
  const camara = useRef<CameraRef>(null);
  const fuente = useRef<GeoJSONSourceRef>(null);
  const puntos = useMemo(() => puntosDe(lugares), [lugares]);

  useEffect(() => {
    const recuadro = recuadroDe(encuadre);
    if (listo && recuadro) camara.current?.fitBounds(recuadro, { padding: MARGEN, duration: 500 });
  }, [listo, encuadre]);

  useEffect(() => {
    if (listo && ir) camara.current?.flyTo({ center: [ir.lng, ir.lat], zoom: 13, duration: 900 });
  }, [listo, ir]);

  // La tarjeta del lugar tapa la mitad de abajo: el punto elegido sube a la de arriba.
  const elegidoLat = elegido?.lat;
  const elegidoLng = elegido?.lng;
  useEffect(() => {
    if (elegidoLat === undefined || elegidoLng === undefined) return;
    camara.current?.easeTo({ center: [elegidoLng, elegidoLat], padding: { ...MARGEN, bottom: 340 }, duration: 400 });
  }, [elegidoLat, elegidoLng]);

  if (!estilo) return <View style={estilos.lienzo} />;
  return (
    <View style={estilos.lienzo}>
      <MapaNativo
        // Con la vista por defecto, el plano se queda negro al volver a la app desde otra.
        androidView="texture"
        mapStyle={estilo}
        style={StyleSheet.absoluteFill}
        touchRotate={false}
        touchPitch={false}
        compass={false}
        logo={false}
        attribution={false}
        onDidFinishLoadingMap={() => setListo(true)}
        onPress={() => onElegir(null)}>
        <Images images={PINES} />
        <Camera ref={camara} initialViewState={{ bounds: recuadroDe(encuadre) ?? PAIS, padding: MARGEN }} minZoom={4} maxZoom={18} />
        <GeoJSONSource
          ref={fuente}
          id="lugares"
          data={puntos}
          cluster
          clusterRadius={46}
          clusterMaxZoom={13}
          hitbox={{ top: 22, right: 22, bottom: 22, left: 22 }}
          onPress={(e) => {
            e.stopPropagation();
            const f = e.nativeEvent.features[0];
            if (!f || f.geometry.type !== 'Point') return;
            const centro = f.geometry.coordinates as [number, number];
            if (f.properties?.cluster_id != null) {
              void fuente.current
                ?.getClusterExpansionZoom(Number(f.properties.cluster_id))
                .then((zoom) => camara.current?.easeTo({ center: centro, zoom: zoom + 0.3, duration: 400 }))
                .catch(() => undefined);
            } else if (f.properties?.clave) onElegir(String(f.properties.clave));
          }}>
          <Layer
            id="grupos"
            type="circle"
            filter={['has', 'point_count']}
            paint={{
              'circle-color': AZUL,
              'circle-radius': ['step', ['get', 'point_count'], 22, 10, 26, 40, 32],
              'circle-stroke-width': 3,
              'circle-stroke-color': '#FFFFFF',
            }}
          />
          <Layer
            id="grupos-numero"
            type="symbol"
            filter={['has', 'point_count']}
            layout={{
              'text-field': ['get', 'point_count_abbreviated'],
              'text-font': ['Noto Sans Bold'],
              'text-size': 18,
              'text-allow-overlap': true,
            }}
            paint={{ 'text-color': '#FFFFFF' }}
          />
          <Layer
            id="puntos"
            type="symbol"
            filter={['!', ['has', 'point_count']]}
            layout={{
              ...CLAVADO,
              'icon-image': ['concat', 'pin-', ['get', 'tipo']],
              'icon-size': ['interpolate', ['linear'], ['zoom'], 6, 0.85, 12, 1, 15, 1.15],
            }}
          />
        </GeoJSONSource>
        <GeoJSONSource id="elegido" data={puntosDe(elegido ? [elegido] : [])}>
          <Layer
            id="elegido-punto"
            type="symbol"
            layout={{ ...CLAVADO, 'icon-image': ['concat', 'pin-', ['get', 'tipo'], '-elegido'], 'icon-size': 1.35 }}
          />
        </GeoJSONSource>
        <GeoJSONSource
          id="yo"
          data={{
            type: 'FeatureCollection',
            features: yo ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [yo.lng, yo.lat] } }] : [],
          }}>
          <Layer id="yo-halo" type="circle" paint={{ 'circle-color': AZUL, 'circle-opacity': 0.18, 'circle-radius': 22 }} />
          <Layer
            id="yo-punto"
            type="circle"
            paint={{ 'circle-color': AZUL, 'circle-radius': 7, 'circle-stroke-width': 3, 'circle-stroke-color': '#FFFFFF' }}
          />
        </GeoJSONSource>
      </MapaNativo>
      <CreditosMapa abajo={abajo} />
    </View>
  );
}

/** La licencia de los datos exige citarlos a la vista. */
export function CreditosMapa({ abajo = 0 }: { abajo?: number }) {
  return (
    <View pointerEvents="none" style={[estilos.creditos, { bottom: 6 + abajo }]}>
      <Texto numberOfLines={1} allowFontScaling={false} style={{ fontSize: 9.5, lineHeight: 13, color: colores.tinta2 }}>
        OpenFreeMap © OpenMapTiles © OpenStreetMap
      </Texto>
    </View>
  );
}

/** Las marcas llevan borde blanco y se ven igual sobre el plano claro y el oscuro. */
export const AZUL = '#1A50FF';

const estilos = crearEstilos(() => ({
  lienzo: { flex: 1, backgroundColor: PLANO.tierra, overflow: 'hidden' },
  creditos: { position: 'absolute', left: 6, backgroundColor: ES_NOCHE ? 'rgba(20, 23, 32, 0.85)' : 'rgba(255, 255, 255, 0.8)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
}));
