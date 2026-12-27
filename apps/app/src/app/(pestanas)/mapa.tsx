import * as Location from 'expo-location';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, List, LocateFixed, Map as IconoMapa, MapPin, Navigation, WifiOff, X } from 'lucide-react-native';
import { useCallback, useContext, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Aviso, Boton, Cargando, EspacioBarra, Texto } from '@/componentes/base';
import { OpcionGrande } from '@/componentes/cristal';
import { COLOR_TIPO, MapaApp, type Punto } from '@/componentes/mapa-app';
import { type Lugar, lugaresDeMapa, type PuntosMapa, type TipoLugar } from '@/datos/lugares';
import { direccionLugar, mismoSitio, NOMBRE_TIPO, nombreLugar } from '@/datos/mapa-logica';
import { useDatos } from '@/datos/usar-datos';
import { colores, ES_NOCHE, espacios, fuentes } from '@/tema/tokens';
import { abrirRuta } from '@/util/ruta';

const TIPOS: { tipo: TipoLugar | null; texto: string }[] = [
  { tipo: null, texto: 'Todos' },
  { tipo: 'consultorio', texto: 'Médicos' },
  { tipo: 'clinica', texto: 'Clínicas' },
  { tipo: 'farmacia', texto: 'Farmacias' },
  { tipo: 'laboratorio', texto: 'Laboratorios' },
  { tipo: 'imagen', texto: 'Rayos X' },
];

/** «Cómo llegar»: el mapa con los lugares o los mismos lugares en lista (también es la salida si el mapa no carga). */
export default function Mapa() {
  const enfocada = useIsFocused();
  const barra = useContext(EspacioBarra);
  const { datos, error, recargar } = useDatos<PuntosMapa>('/mapa', 'No pudimos cargar los lugares.');
  const [tipo, setTipo] = useState<TipoLugar | null>(null);
  const [enLista, setEnLista] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [clave, setClave] = useState<string | null>(null);
  const [yo, setYo] = useState<Punto | null>(null);
  const [ubicando, setUbicando] = useState(false);

  const todos = useMemo(() => (datos ? lugaresDeMapa(datos) : null), [datos]);
  // Un tipo sin ningún lugar no se ofrece: llevaría a un mapa vacío.
  const tipos = TIPOS.filter((t) => !t.tipo || t.tipo === tipo || todos?.some((l) => l.tipo === t.tipo));
  const lugares = useMemo(() => (todos ?? []).filter((l) => !tipo || l.tipo === tipo), [todos, tipo]);
  const elegido = lugares.find((l) => l.clave === clave) ?? null;

  const sinMapa = useCallback(() => {
    setEnLista(true);
    setAviso('No pudimos cargar el mapa. Aquí tienes los lugares en lista.');
  }, []);

  const ubicarme = async () => {
    setUbicando(true);
    setAviso(null);
    try {
      const permiso = await Location.requestForegroundPermissionsAsync();
      if (permiso.status !== 'granted') {
        setAviso('Activa la ubicación en los ajustes del teléfono.');
        return;
      }
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setYo({ lat: p.coords.latitude, lng: p.coords.longitude });
    } catch {
      setAviso('No encontramos tu ubicación. Activa el GPS e inténtalo de nuevo.');
    } finally {
      setUbicando(false);
    }
  };

  const cabecera = (
    <View style={{ gap: 10 }} pointerEvents="box-none">
      <View style={estilos.barra} pointerEvents="box-none">
        <BotonRedondo
          icono={ArrowLeft}
          etiqueta="Volver"
          flotante={!enLista}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/inicio'))}
        />
        {enLista ? (
          <Texto variante="titulo" accessibilityRole="header" style={{ flex: 1 }}>
            Lugares
          </Texto>
        ) : (
          <View style={{ flex: 1 }} pointerEvents="none" />
        )}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setEnLista(!enLista);
            setAviso(null);
          }}
          style={({ pressed }) => [estilos.cambio, !enLista && estilos.flotante, pressed && { opacity: 0.7 }]}>
          {enLista ? <IconoMapa size={18} color={colores.tinta} /> : <List size={18} color={colores.tinta} />}
          <Texto style={{ fontFamily: fuentes.semi }}>{enLista ? 'Mapa' : 'Lista'}</Texto>
        </Pressable>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingBottom: 8 }}>
        {tipos.map((t) => {
          const puesto = t.tipo === tipo;
          return (
            <Pressable
              key={t.texto}
              accessibilityRole="button"
              accessibilityState={{ selected: puesto }}
              onPress={() => {
                setTipo(t.tipo);
                setClave(null);
              }}
              style={[estilos.chip, !enLista && estilos.flotante, enLista && { backgroundColor: colores.superficie2 }, puesto && { backgroundColor: colores.tinta }]}>
              {t.tipo ? <View style={[estilos.punto, { backgroundColor: COLOR_TIPO[t.tipo] }]} /> : null}
              <Texto style={{ fontFamily: fuentes.semi }} color={puesto ? colores.sobreTinta : colores.tinta}>
                {t.texto}
              </Texto>
            </Pressable>
          );
        })}
      </ScrollView>
      {aviso ? (
        <View style={[estilos.aviso, !enLista && estilos.flotante]} accessibilityLiveRegion="polite">
          <Texto variante="cuerpoSm" style={{ flex: 1 }}>
            {aviso}
          </Texto>
        </View>
      ) : null}
    </View>
  );

  if (error || todos === null || todos.length === 0 || enLista) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colores.fondo }} edges={['top', 'left', 'right']}>
        {cabecera}
        {error ? (
          <Aviso
            icono={WifiOff}
            titulo="No pudimos cargar los lugares"
            texto={error}
            accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void recargar()} />}
          />
        ) : todos === null ? (
          <Cargando />
        ) : (
          <FlatList
            data={lugares}
            keyExtractor={(l) => l.clave}
            renderItem={({ item }) => <FilaLugar lugar={item} />}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: barra + espacios.md }}
            ListEmptyComponent={
              <Aviso
                icono={MapPin}
                titulo="Todavía no hay lugares"
                texto={tipo ? 'No hay ninguno de este tipo. Prueba con otro.' : 'Prueba más tarde.'}
              />
            }
          />
        )}
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {enfocada ? <StatusBar style={ES_NOCHE ? 'light' : 'dark'} /> : null}
      <MapaApp lugares={lugares} elegido={elegido} yo={yo} onElegir={setClave} onFallo={sinMapa} abajo={barra} />
      <SafeAreaView style={StyleSheet.absoluteFill} edges={['top', 'left', 'right']} pointerEvents="box-none">
        {cabecera}
        <View style={{ flex: 1 }} pointerEvents="none" />
        <View style={[estilos.abajo, { paddingBottom: barra + 26 }]} pointerEvents="box-none">
          <View style={{ alignItems: 'flex-end' }} pointerEvents="box-none">
            <BotonRedondo icono={LocateFixed} etiqueta="Ir a mi ubicación" flotante cargando={ubicando} onPress={() => void ubicarme()} />
          </View>
          {elegido ? <FichaLugar key={elegido.clave} sitio={mismoSitio(lugares, elegido.clave)} onCerrar={() => setClave(null)} onElegir={setClave} /> : null}
        </View>
      </SafeAreaView>
    </View>
  );
}

function BotonRedondo({
  icono: Icono,
  etiqueta,
  onPress,
  flotante = false,
  cargando = false,
}: {
  icono: typeof ArrowLeft;
  etiqueta: string;
  onPress: () => void;
  flotante?: boolean;
  cargando?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ busy: cargando }}
      disabled={cargando}
      onPress={onPress}
      style={({ pressed }) => [estilos.redondo, flotante && estilos.flotante, pressed && { opacity: 0.7 }]}>
      {cargando ? <ActivityIndicator color={colores.tinta} /> : <Icono size={21} color={colores.tinta} strokeWidth={2.1} />}
    </Pressable>
  );
}

/** El lugar tocado. Si en el mismo edificio hay varios, se pasa de uno a otro. */
function FichaLugar({ sitio, onCerrar, onElegir }: { sitio: Lugar[]; onCerrar: () => void; onElegir: (clave: string) => void }) {
  const lugar = sitio[0];
  const otros = sitio.slice(1);
  const medicos = lugar.medicos.length;
  const [viendo, setViendo] = useState(false);
  return (
    <View style={[estilos.ficha, estilos.flotante]}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <View style={[estilos.punto, { backgroundColor: COLOR_TIPO[lugar.tipo] }]} />
            <Texto variante="cuerpoSm" color={colores.tenue}>
              {NOMBRE_TIPO[lugar.tipo]}
            </Texto>
          </View>
          <Texto variante="subtitulo" numberOfLines={2} accessibilityLiveRegion="polite">
            {nombreLugar(lugar)}
          </Texto>
          <Texto variante="cuerpoSm" color={colores.tenue} numberOfLines={2}>
            {direccionLugar(lugar)}
          </Texto>
          {medicos > 0 ? (
            <Texto variante="cuerpoSm" color={colores.tinta2} numberOfLines={1}>
              {medicos === 1 ? lugar.medicos[0].nombre : `${medicos} profesionales`}
            </Texto>
          ) : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" hitSlop={6} onPress={onCerrar} style={estilos.cerrar}>
          <X size={18} color={colores.tinta} strokeWidth={2.2} />
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton titulo="Cómo llegar" variante="utilidad" icono={Navigation} compacto style={{ flex: 1 }} onPress={() => abrirRuta(lugar.lat, lugar.lng)} />
        {lugar.enlace ? (
          <Boton titulo="Ver ficha" variante="secundario" compacto style={{ flex: 1 }} onPress={() => router.push(lugar.enlace as never)} />
        ) : medicos > 1 ? (
          <Boton titulo={viendo ? 'Cerrar' : 'Ver médicos'} variante="secundario" compacto style={{ flex: 1 }} onPress={() => setViendo(!viendo)} />
        ) : null}
      </View>
      {/* Un consultorio compartido no tiene ficha propia: se abre la de cada médico. */}
      {viendo ? (
        <ScrollView style={{ maxHeight: 240 }} contentContainerStyle={{ gap: 8 }}>
          {lugar.medicos.map((m) => (
            <OpcionGrande
              key={m.medicoId}
              titulo={m.nombre}
              detalle={m.especialidades.join(', ') || m.profesion}
              onPress={() => router.push({ pathname: '/medico/[id]', params: { id: m.medicoId } })}
            />
          ))}
        </ScrollView>
      ) : null}
      {otros.length > 0 ? (
        <Pressable accessibilityRole="button" onPress={() => onElegir(otros[otros.length - 1].clave)} style={{ paddingVertical: 8 }}>
          <Texto variante="cuerpoSm" color={colores.aguaTexto} style={{ fontFamily: fuentes.semi, textAlign: 'center' }}>
            {otros.length === 1 ? 'Hay otro lugar en este edificio. Verlo' : `Hay ${otros.length} lugares más en este edificio. Ver otro`}
          </Texto>
        </Pressable>
      ) : null}
    </View>
  );
}

function FilaLugar({ lugar }: { lugar: Lugar }) {
  const nombre = nombreLugar(lugar);
  const direccion = direccionLugar(lugar);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Cómo llegar a ${nombre}. ${NOMBRE_TIPO[lugar.tipo]}. ${direccion}`}
      onPress={() => abrirRuta(lugar.lat, lugar.lng)}
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 }, pressed && { opacity: 0.6 }]}>
      <View style={{ flex: 1, gap: 1 }}>
        <Texto variante="encabezado">{nombre}</Texto>
        <Texto variante="cuerpoSm" color={colores.tenue}>
          {direccion}
        </Texto>
        <Texto variante="cuerpoSm" color={colores.tenue} numberOfLines={1}>
          {lugar.medicos.length > 0 ? lugar.medicos.map((m) => m.nombre).join(' · ') : NOMBRE_TIPO[lugar.tipo]}
        </Texto>
      </View>
      <View style={[estilos.redondo, { backgroundColor: colores.aguaSuave }]}>
        <Navigation size={19} color={colores.aguaTexto} strokeWidth={2.1} />
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  barra: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 10 },
  flotante: {
    backgroundColor: colores.superficie,
    elevation: 3,
    shadowColor: colores.tinta,
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  redondo: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.superficie2 },
  cambio: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, borderRadius: 24, paddingHorizontal: 16, backgroundColor: colores.superficie2 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, borderRadius: 24, paddingHorizontal: 16 },
  punto: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: '#FFFFFF' },
  aviso: { marginHorizontal: 20, borderRadius: 16, padding: 14, backgroundColor: colores.superficie2 },
  abajo: { paddingHorizontal: 16, gap: 12 },
  ficha: { borderRadius: 24, padding: 18, gap: 14 },
  cerrar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.superficie2 },
});
