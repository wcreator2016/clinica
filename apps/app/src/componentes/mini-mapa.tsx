import { Camera, GeoJSONSource, Layer, Map as MapaNativo } from '@maplibre/maplibre-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AZUL, CreditosMapa, useEstiloMapa } from '@/componentes/mapa-app';
import { PLANO } from '@/componentes/web/plano-mapa';

/** Un lugar en el mapa, quieto: para reconocer la zona. Si el mapa no carga, no ocupa sitio. */
export function MiniMapa({ lat, lng, alto = 150 }: { lat: number; lng: number; alto?: number }) {
  const [fallo, setFallo] = useState(false);
  const estilo = useEstiloMapa(useCallback(() => setFallo(true), []), true);
  if (fallo) return null;
  return (
    <View
      style={{ height: alto, backgroundColor: PLANO.tierra, overflow: 'hidden' }}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {estilo ? (
        <MapaNativo
          key={`${lat},${lng}`}
          androidView="texture"
          mapStyle={estilo}
          style={StyleSheet.absoluteFill}
          dragPan={false}
          touchZoom={false}
          doubleTapZoom={false}
          touchRotate={false}
          touchPitch={false}
          compass={false}
          logo={false}
          attribution={false}>
          <Camera initialViewState={{ center: [lng, lat], zoom: 14.5 }} />
          <GeoJSONSource id="lugar" data={{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [lng, lat] } }}>
            <Layer id="lugar-punto" type="circle" paint={{ 'circle-color': AZUL, 'circle-radius': 11, 'circle-stroke-width': 4, 'circle-stroke-color': '#FFFFFF' }} />
          </GeoJSONSource>
        </MapaNativo>
      ) : null}
      <CreditosMapa />
    </View>
  );
}
