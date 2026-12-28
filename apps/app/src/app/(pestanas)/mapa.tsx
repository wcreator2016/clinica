import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, Check, ChevronDown, FlaskConical, Hospital, List, LocateFixed, Map as IconoMapa, MapPin, MapPinOff, Navigation, Pill, ScanLine, SlidersHorizontal, Stethoscope, WifiOff, X } from 'lucide-react-native';
import { useCallback, useContext, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Aviso, Boton, EspacioBarra, Texto } from '@/componentes/base';
import { OpcionGrande } from '@/componentes/cristal';
import { HojaFiltros } from '@/componentes/directorio/hoja-filtros';
import { HojaArrastrable } from '@/componentes/hoja-arrastrable';
import { ListaEsqueleto } from '@/componentes/esqueleto';
import { LineaEstado, TarjetaLugarApp } from '@/componentes/lugar-app';
import { COLOR_TIPO, MapaApp } from '@/componentes/mapa-app';
import { useCiudad } from '@/datos/ciudad';
import { metrosEntre, porCercania } from '@/datos/horario-texto';
import { type Lugar, lugaresDeMapa, type PuntosMapa, type TipoLugar } from '@/datos/lugares';
import { direccionLugar, mismoSitio, NOMBRE_TIPO, nombreLugar } from '@/datos/mapa-logica';
import { type Punto, useUbicacion } from '@/datos/ubicacion';
import { useDatos } from '@/datos/usar-datos';
import { Tocable } from '@/componentes/tocable';
import { crearEstilos } from '@/tema/estilos';
import { bordeVidrio, colores, ES_NOCHE, fondoActivo, fuentes, sobreRelleno } from '@/tema/tokens';
import { abrirRuta } from '@/util/ruta';

const TIPOS: { tipo: TipoLugar | null; texto: string }[] = [
  { tipo: null, texto: 'Todos' },
  { tipo: 'consultorio', texto: 'Médicos' },
  { tipo: 'clinica', texto: 'Clínicas' },
  { tipo: 'farmacia', texto: 'Farmacias' },
  { tipo: 'laboratorio', texto: 'Laboratorios' },
  { tipo: 'imagen', texto: 'Rayos X' },
];

/** Los mismos dibujos que llevan las gotas del mapa. */
const ICONO_TIPO: Record<TipoLugar, typeof MapPin> = {
  consultorio: Stethoscope,
  clinica: Hospital,
  farmacia: Pill,
  laboratorio: FlaskConical,
  imagen: ScanLine,
};

/** El icono de un tipo en su cuadro de color; `invertido`, sobre el azul de lo elegido. */
function IconoDeTipo({ tipo, tamano, invertido = false }: { tipo: TipoLugar | null; tamano: number; invertido?: boolean }) {
  const Icono = tipo ? ICONO_TIPO[tipo] : MapPin;
  const color = tipo ? COLOR_TIPO[tipo] : fondoActivo;
  return (
    <View style={[estilos.icono, { width: tamano, height: tamano, borderRadius: tamano / 3, backgroundColor: invertido ? '#FFFFFF' : color }]}>
      <Icono size={Math.round(tamano * 0.6)} color={invertido ? color : '#FFFFFF'} strokeWidth={2.3} />
    </View>
  );
}

/** «Cómo llegar»: el mapa con los lugares o los mismos lugares en lista (también es la salida si el mapa no carga). */
export default function Mapa() {
  const enfocada = useIsFocused();
  const barra = useContext(EspacioBarra);
  const { datos, error, recargar } = useDatos<PuntosMapa>('/mapa', 'No pudimos cargar los lugares.');
  const [tipo, setTipo] = useState<TipoLugar | null>(null);
  const [enLista, setEnLista] = useState(false);
  const [filtrando, setFiltrando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [clave, setClave] = useState<string | null>(null);
  const [ir, setIr] = useState<Punto | null>(null);
  const { yo, ubicando, ubicar } = useUbicacion();
  // Desde un directorio llega con su tipo y su ciudad; `t` marca cada toque.
  const { tipo: tipoPedido, ciudad: ciudadPedida, t } = useLocalSearchParams<{ tipo?: string; ciudad?: string; t?: string }>();
  const { ciudad: suya } = useCiudad();
  const [ciudad, setCiudad] = useState<string | null>(null);
  const [tocado, setTocado] = useState<string | undefined>(undefined);
  if (t !== tocado) {
    setTocado(t);
    setTipo(TIPOS.find((x) => x.tipo === tipoPedido)?.tipo ?? null);
    setCiudad(ciudadPedida || null);
    setClave(null);
    setIr(null);
    setEnLista(false);
  }

  const todos = useMemo(() => (datos ? lugaresDeMapa(datos) : null), [datos]);
  // Un tipo sin ningún lugar no se ofrece: llevaría a un mapa vacío.
  const tipos = TIPOS.filter((t) => !t.tipo || t.tipo === tipo || todos?.some((l) => l.tipo === t.tipo));
  const lugares = useMemo(() => (todos ?? []).filter((l) => !tipo || l.tipo === tipo), [todos, tipo]);
  // Se empieza por su ciudad: Venezuela entera, en un teléfono, son cuatro números juntos.
  const encuadre = useMemo(() => {
    const cerca = lugares.filter((l) => l.ciudad === (ciudad ?? suya));
    return cerca.length > 0 ? cerca : lugares;
  }, [lugares, ciudad, suya]);
  const enOrden = useMemo(() => (yo ? porCercania(lugares, yo) : [...encuadre, ...lugares.filter((l) => !encuadre.includes(l))]), [lugares, encuadre, yo]);
  const elegido = lugares.find((l) => l.clave === clave) ?? null;

  const sinMapa = useCallback(() => {
    setEnLista(true);
    setAviso('No pudimos cargar el mapa. Aquí tienes los lugares en lista.');
  }, []);

  const ubicarme = async () => {
    setAviso(null);
    const r = await ubicar();
    if ('error' in r) setAviso(r.error);
    // Otro objeto cada vez: si ya se movió por el mapa, vuelve a llevarle.
    else setIr({ ...r.punto });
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
        {enLista && !tipo ? (
          <Texto variante="titulo" accessibilityRole="header" style={{ flex: 1 }}>
            Lugares
          </Texto>
        ) : (
          <View style={{ flex: 1 }} pointerEvents="none" />
        )}
        <BotonFiltrar tipo={tipo} flotante={!enLista} onPress={() => setFiltrando(true)} />
      </View>
      {aviso ? (
        <View style={[estilos.aviso, !enLista && estilos.flotante]} accessibilityLiveRegion="polite">
          <Texto variante="cuerpoSm" style={{ flex: 1 }}>
            {aviso}
          </Texto>
        </View>
      ) : null}
    </View>
  );

  const hoja = (
    <HojaFiltros titulo="¿Qué buscas?" visible={filtrando} onCerrar={() => setFiltrando(false)}>
      <View style={{ gap: 10 }}>
        {tipos.map((t) => (
          <OpcionTipo
            key={t.texto}
            tipo={t.tipo}
            texto={t.texto}
            puesta={t.tipo === tipo}
            onPress={() => {
              setTipo(t.tipo);
              setClave(null);
              setFiltrando(false);
            }}
          />
        ))}
      </View>
    </HojaFiltros>
  );
  const cambiarVista = (
    <Tocable
      accessibilityRole="button"
      accessibilityLabel={enLista ? 'Ver en el mapa' : 'Ver en lista'}
      onPress={() => {
        setEnLista(!enLista);
        setAviso(null);
      }}
      // En la lista va relleno: blanco se confunde con las tarjetas que tapa.
      style={[estilos.pildora, estilos.flotante, enLista && { backgroundColor: fondoActivo }]}>
      {enLista ? <IconoMapa size={20} color={sobreRelleno} /> : <List size={20} color={colores.tinta} />}
      <Texto maxFontSizeMultiplier={1.3} color={enLista ? sobreRelleno : colores.tinta} style={{ fontFamily: fuentes.semi }}>
        {enLista ? 'Mapa' : 'Lista'}
      </Texto>
    </Tocable>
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
          <View style={{ paddingHorizontal: 20 }}>
            <ListaEsqueleto filas={5} alto={104} />
          </View>
        ) : (
          <FlatList
            data={enOrden}
            keyExtractor={(l) => l.clave}
            renderItem={({ item }) => <FilaLugar lugar={item} yo={yo} />}
            contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: barra + 80 }}
            ListEmptyComponent={
              <Aviso
                icono={tipo ? MapPinOff : MapPin}
                titulo="No hay lugares"
                accion={tipo ? <Boton titulo="Limpiar filtros" variante="utilidad" onPress={() => setTipo(null)} /> : undefined}
              />
            }
          />
        )}
        {!error && todos !== null && todos.length > 0 ? (
          <View style={[estilos.volverAlMapa, { bottom: barra + 12 }]} pointerEvents="box-none">
            {cambiarVista}
          </View>
        ) : null}
        {hoja}
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {enfocada ? <StatusBar style={ES_NOCHE ? 'light' : 'dark'} /> : null}
      <MapaApp lugares={lugares} encuadre={encuadre} elegido={elegido} yo={yo} ir={ir} onElegir={setClave} onFallo={sinMapa} abajo={barra} />
      <SafeAreaView style={StyleSheet.absoluteFill} edges={['top', 'left', 'right']} pointerEvents="box-none">
        {cabecera}
        <View style={{ flex: 1 }} pointerEvents="none" />
        <View style={[estilos.abajo, { paddingBottom: barra + 26 }]} pointerEvents="box-none">
          <View style={estilos.acciones} pointerEvents="box-none">
            {cambiarVista}
            <BotonRedondo icono={LocateFixed} etiqueta="Ir a mi ubicación" flotante cargando={ubicando} onPress={() => void ubicarme()} />
          </View>
          {elegido ? <FichaLugar key={elegido.clave} sitio={mismoSitio(lugares, elegido.clave)} yo={yo} onCerrar={() => setClave(null)} onElegir={setClave} /> : null}
        </View>
      </SafeAreaView>
      {hoja}
    </View>
  );
}

/** Un solo botón para los seis tipos: dice cuál está puesto y abre la lista grande. */
function BotonFiltrar({ tipo, flotante, onPress }: { tipo: TipoLugar | null; flotante: boolean; onPress: () => void }) {
  const texto = TIPOS.find((t) => t.tipo === tipo)?.texto;
  const color = tipo ? sobreRelleno : colores.tinta;
  return (
    <Tocable
      accessibilityRole="button"
      accessibilityLabel={tipo ? `Viendo ${texto}. Cambiar` : 'Filtrar los lugares'}
      onPress={onPress}
      style={[estilos.pildora, flotante && estilos.flotante, tipo !== null && { backgroundColor: fondoActivo }]}>
      {tipo ? <IconoDeTipo tipo={tipo} tamano={28} invertido /> : <SlidersHorizontal size={20} color={color} strokeWidth={2.1} />}
      <Texto maxFontSizeMultiplier={1.3} numberOfLines={1} color={color} style={{ fontFamily: fuentes.semi, flexShrink: 1 }}>
        {tipo ? texto : 'Filtrar'}
      </Texto>
      {tipo ? <ChevronDown size={18} color={color} strokeWidth={2.2} /> : null}
    </Tocable>
  );
}

function OpcionTipo({ tipo, texto, puesta, onPress }: { tipo: TipoLugar | null; texto: string; puesta: boolean; onPress: () => void }) {
  const color = puesta ? sobreRelleno : colores.tinta;
  return (
    <Tocable
      vibra="seleccion"
      accessibilityRole="button"
      accessibilityState={{ selected: puesta }}
      onPress={onPress}
      style={[estilos.opcion, puesta && { backgroundColor: fondoActivo, borderColor: fondoActivo }]}>
      <IconoDeTipo tipo={tipo} tamano={40} invertido={puesta} />
      <Texto variante="encabezado" color={color} style={{ flex: 1 }}>
        {texto}
      </Texto>
      {puesta ? <Check size={24} color={color} strokeWidth={2.4} /> : null}
    </Tocable>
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
    <Tocable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ busy: cargando }}
      disabled={cargando}
      onPress={onPress}
      style={[estilos.redondo, flotante && estilos.flotante]}>
      {cargando ? <ActivityIndicator color={colores.tinta} /> : <Icono size={21} color={colores.tinta} strokeWidth={2.1} />}
    </Tocable>
  );
}

/** El lugar tocado. Si en el mismo edificio hay varios, se pasa de uno a otro. */
function FichaLugar({ sitio, yo, onCerrar, onElegir }: { sitio: Lugar[]; yo: Punto | null; onCerrar: () => void; onElegir: (clave: string) => void }) {
  const lugar = sitio[0];
  const otros = sitio.slice(1);
  const medicos = lugar.medicos.length;
  const [viendo, setViendo] = useState(false);
  return (
    <HojaArrastrable onCerrar={onCerrar} style={[estilos.ficha, estilos.flotante]} asa={
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <IconoDeTipo tipo={lugar.tipo} tamano={26} />
            <Texto variante="cuerpoSm" color={colores.tenue}>
              {NOMBRE_TIPO[lugar.tipo]}
            </Texto>
          </View>
          <Texto variante="subtitulo" numberOfLines={2} accessibilityLiveRegion="polite">
            {nombreLugar(lugar)}
          </Texto>
          <LineaEstado horario={lugar.horario} metros={yo ? metrosEntre(yo, lugar) : null} />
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
      }>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton titulo="Cómo llegar" variante="utilidad" icono={Navigation} compacto style={estilos.medio} onPress={() => abrirRuta(lugar.lat, lugar.lng)} />
        {lugar.enlace ? (
          <Boton titulo="Ver ficha" variante="secundario" compacto style={estilos.medio} onPress={() => router.push(lugar.enlace as never)} />
        ) : medicos > 1 ? (
          <Boton titulo={viendo ? 'Cerrar' : 'Ver médicos'} variante="secundario" compacto style={estilos.medio} onPress={() => setViendo(!viendo)} />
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
    </HojaArrastrable>
  );
}

function FilaLugar({ lugar, yo }: { lugar: Lugar; yo: Punto | null }) {
  const nombre = nombreLugar(lugar);
  const medicos = lugar.medicos.length;
  const quien = medicos === 0 ? null : medicos === 1 ? lugar.medicos[0].nombre : `${medicos} profesionales`;
  return (
    <TarjetaLugarApp
      nombre={nombre}
      detalle={[NOMBRE_TIPO[lugar.tipo], quien].filter(Boolean).join(' · ')}
      direccion={direccionLugar(lugar)}
      horario={lugar.horario}
      metros={yo ? metrosEntre(yo, lugar) : null}
      destino={lugar}
      onPress={() => (lugar.enlace ? router.push(lugar.enlace as never) : abrirRuta(lugar.lat, lugar.lng))}
    />
  );
}

const estilos = crearEstilos(() => ({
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
  pildora: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, borderRadius: 24, paddingHorizontal: 16, flexShrink: 1, backgroundColor: colores.superficie2 },
  acciones: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  volverAlMapa: { position: 'absolute', left: 16 },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingLeft: 12, paddingRight: 18, paddingVertical: 9, borderRadius: 20, borderWidth: 1, borderColor: bordeVidrio, backgroundColor: colores.superficie },
  icono: { alignItems: 'center', justifyContent: 'center' },
  aviso: { marginHorizontal: 20, borderRadius: 16, padding: 14, backgroundColor: colores.superficie2 },
  abajo: { paddingHorizontal: 16, gap: 12 },
  ficha: { borderRadius: 24, padding: 18, gap: 14 },
  // A medias en 360 px: con el relleno normal, «Cómo llegar» se parte en dos líneas.
  medio: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', paddingHorizontal: 10 },
  cerrar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.superficie2 },
}));
