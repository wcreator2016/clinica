import { Camera, type CameraRef, GeoJSONSource, Layer, Map as MapaNativo } from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { ArrowLeft, CircleCheck, LocateFixed, MapPin, MapPinned, Minus, Plus, WifiOff } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Aviso, Boton, Texto } from '@/componentes/base';
import { AZUL, CreditosMapa, PAIS, type Punto, useEstiloMapa } from '@/componentes/mapa-app';
import { enVenezuela, puntoDeCiudad } from '@/datos/ciudades';
import { circuloDe } from '@/datos/mapa-logica';
import { crearEstilos } from '@/tema/estilos';
import { colores, fuentes } from '@/tema/tokens';

export type { Punto };

/** Zoom con el que una zona de `radioKm` cabe entera en la pantalla. */
const zoomPara = (radioKm: number) => Math.max(5.5, Math.min(13, 13.4 - Math.log2(radioKm)));
/** Más lejos que esto no se distingue la calle: antes de aceptar hay que acercarse. */
const ZOOM_CALLE = 14;

/**
 * Marcar un lugar en el mapa. Abre un mapa a pantalla completa con la marca quieta en el centro: se mueve el
 * mapa por debajo, que es más fácil que acertar con el dedo. Con `radioKm`, pinta hasta dónde llega la zona.
 */
export function ElegirLugar({
  valor,
  onCambiar,
  ciudad,
  radioKm,
  que = 'el lugar',
}: {
  valor: Punto | null;
  onCambiar: (p: Punto) => void;
  /** Ciudad ya escrita: el mapa se abre en ella. */
  ciudad?: string;
  radioKm?: number;
  /** Qué se marca: «el consultorio», «el centro de tu zona». */
  que?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      {valor ? (
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <CircleCheck size={26} color={colores.aguaTexto} strokeWidth={2.2} />
          <Texto variante="cuerpo" style={{ flex: 1 }}>
            Marcado en el mapa
          </Texto>
        </View>
      ) : null}
      <Boton
        titulo={valor ? 'Cambiar en el mapa' : 'Marcar en el mapa'}
        etiquetaAccesible={valor ? `Cambiar ${que} en el mapa` : `Marcar ${que} en el mapa`}
        icono={MapPinned}
        variante="secundario"
        compacto
        onPress={() => setAbierto(true)}
      />
      {abierto ? (
        <MapaPantalla
          valor={valor}
          ciudad={ciudad}
          radioKm={radioKm}
          que={que}
          onCerrar={() => setAbierto(false)}
          onElegir={(p) => {
            onCambiar(p);
            setAbierto(false);
          }}
        />
      ) : null}
    </View>
  );
}

function MapaPantalla({
  valor,
  ciudad,
  radioKm,
  que,
  onCerrar,
  onElegir,
}: {
  valor: Punto | null;
  ciudad?: string;
  radioKm?: number;
  que: string;
  onCerrar: () => void;
  onElegir: (p: Punto) => void;
}) {
  const margen = useSafeAreaInsets();
  const [fallo, setFallo] = useState(false);
  const alFallar = useCallback(() => setFallo(true), []);
  const estilo = useEstiloMapa(alFallar, true);
  const camara = useRef<CameraRef>(null);
  const [inicio] = useState(() => valor ?? puntoDeCiudad(ciudad));
  const zoomMinimo = radioKm ? zoomPara(radioKm) - 1.5 : ZOOM_CALLE;
  const [vista, setVista] = useState<{ centro: Punto; zoom: number } | null>(null);
  const [ubicando, setUbicando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const cerca = vista !== null && vista.zoom >= zoomMinimo - 0.05;

  const acercar = (n: number) => {
    if (vista) camara.current?.zoomTo(Math.max(5, Math.min(18, vista.zoom + n)), { duration: 300 });
  };
  const usarUbicacion = async () => {
    setUbicando(true);
    setAviso(null);
    try {
      const permiso = await Location.requestForegroundPermissionsAsync();
      if (permiso.status !== 'granted') {
        setAviso('Sin permiso de ubicación. Mueve el mapa con el dedo.');
        return;
      }
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      camara.current?.flyTo({ center: [p.coords.longitude, p.coords.latitude], zoom: radioKm ? zoomPara(radioKm) : 16.5, duration: 900 });
    } catch {
      setAviso('No pudimos obtener tu ubicación. Mueve el mapa con el dedo.');
    } finally {
      setUbicando(false);
    }
  };
  const aceptar = () => {
    if (!vista) return;
    // De lejos la marca caería en cualquier parte: el mismo botón acerca primero.
    if (!cerca) return camara.current?.zoomTo(Math.min(zoomMinimo, vista.zoom + 4), { duration: 500 });
    if (!enVenezuela(vista.centro)) return setAviso('Ese punto queda fuera de Venezuela.');
    onElegir({ lat: Number(vista.centro.lat.toFixed(6)), lng: Number(vista.centro.lng.toFixed(6)) });
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onCerrar} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#EEF2FB' }}>
        {estilo && !fallo ? (
          <MapaNativo
            androidView="texture"
            mapStyle={estilo}
            style={StyleSheet.absoluteFill}
            touchRotate={false}
            touchPitch={false}
            compass={false}
            logo={false}
            attribution={false}
            onRegionDidChange={({ nativeEvent: e }) => {
              setVista({ centro: { lng: e.center[0], lat: e.center[1] }, zoom: e.zoom });
              setAviso(null);
            }}>
            <Camera
              ref={camara}
              initialViewState={inicio ? { center: [inicio.lng, inicio.lat], zoom: radioKm ? zoomPara(radioKm) : valor ? 16.5 : 13 } : { bounds: PAIS }}
              minZoom={4}
              maxZoom={18}
            />
            <GeoJSONSource id="zona" data={{ type: 'FeatureCollection', features: radioKm && vista ? [circuloDe(vista.centro, radioKm)] : [] }}>
              <Layer id="zona-relleno" type="fill" paint={{ 'fill-color': AZUL, 'fill-opacity': 0.14 }} />
              <Layer id="zona-borde" type="line" paint={{ 'line-color': AZUL, 'line-width': 2.5 }} />
            </GeoJSONSource>
          </MapaNativo>
        ) : fallo ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Aviso icono={WifiOff} titulo="No pudimos cargar el mapa" texto="Revisa tu conexión, vuelve atrás e inténtalo de nuevo." />
          </View>
        ) : (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <ActivityIndicator size="large" color={AZUL} accessibilityLabel="Cargando el mapa" />
          </View>
        )}

        {/* La punta de la marca cae justo en el centro del mapa. */}
        {estilo && !fallo ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
            <MapPin size={64} color="#FFFFFF" fill={AZUL} strokeWidth={1.6} style={{ marginBottom: 58 }} />
          </View>
        ) : null}

        <View pointerEvents="box-none" style={[estilos.arriba, { top: margen.top + 12 }]}>
          <Pressable onPress={onCerrar} accessibilityRole="button" accessibilityLabel="Volver" style={estilos.volver}>
            <ArrowLeft size={28} color={TINTA} strokeWidth={2.2} />
            <Texto variante="cuerpo" color={TINTA}>
              Volver
            </Texto>
          </Pressable>
          <View style={{ gap: 10 }}>
            <Redondo icono={Plus} etiqueta="Acercar" onPress={() => acercar(1.5)} />
            <Redondo icono={Minus} etiqueta="Alejar" onPress={() => acercar(-1.5)} />
            <Redondo icono={LocateFixed} etiqueta="Ir a donde estoy" ocupado={ubicando} onPress={() => void usarUbicacion()} />
          </View>
        </View>

        <View pointerEvents="box-none" style={estilos.pie}>
          <View pointerEvents="none" style={{ height: 26 }}>
            <CreditosMapa />
          </View>
          <View style={[estilos.abajo, { paddingBottom: margen.bottom + 16 }]}>
          <Texto variante="cuerpo" color={aviso ? colores.error : colores.tinta} style={{ textAlign: 'center', fontFamily: fuentes.semi }} accessibilityLiveRegion="polite">
            {aviso ?? `Mueve el mapa hasta poner la marca en ${que}.`}
          </Texto>
          <Boton titulo={cerca || !vista ? 'Es aquí' : 'Acercar más'} icono={cerca || !vista ? undefined : Plus} desactivado={!vista} onPress={aceptar} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Redondo({ icono: Icono, etiqueta, onPress, ocupado = false }: { icono: typeof Plus; etiqueta: string; onPress: () => void; ocupado?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={ocupado} accessibilityRole="button" accessibilityLabel={etiqueta} style={({ pressed }) => [estilos.redondo, pressed && { opacity: 0.8 }]}>
      {ocupado ? <ActivityIndicator color={TINTA} /> : <Icono size={28} color={TINTA} strokeWidth={2.3} />}
    </Pressable>
  );
}

/** El plano es claro en los dos aspectos: lo que flota encima también. */
const TINTA = '#141A33';

const estilos = crearEstilos(() => ({
  arriba: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  volver: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 58,
    paddingLeft: 14,
    paddingRight: 22,
    borderRadius: 29,
    backgroundColor: '#FFFFFF',
    elevation: 3,
  },
  redondo: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', elevation: 3 },
  pie: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  abajo: {
    gap: 14,
    padding: 20,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: colores.superficie,
  },
}));
