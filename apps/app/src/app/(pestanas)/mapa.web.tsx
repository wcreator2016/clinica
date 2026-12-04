import { router } from 'expo-router';
import { Building2, FlaskConical, MapPin, Navigation, Pill, Search, Stethoscope, WifiOff, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Aviso, Boton, Cargando, Texto } from '@/componentes/base';
import { COLOR_TIPO, MapaLugares } from '@/componentes/web/mapa-lugares';
import { type Lugar, lugaresDeMapa, type PuntosMapa, type TipoLugar } from '@/datos/lugares';
import { useDatos } from '@/datos/usar-datos';
import { colores, espacios, fuentes, radios, tipografia } from '@/tema/tokens';
import { abrirRuta } from '@/util/ruta';

const TIPOS: { tipo: TipoLugar | null; texto: string; icono: typeof Stethoscope }[] = [
  { tipo: null, texto: 'Todos', icono: MapPin },
  { tipo: 'consultorio', texto: 'Consultorios', icono: Stethoscope },
  { tipo: 'clinica', texto: 'Clínicas', icono: Building2 },
  { tipo: 'farmacia', texto: 'Farmacias', icono: Pill },
  { tipo: 'laboratorio', texto: 'Laboratorios', icono: FlaskConical },
];
const ICONO_TIPO: Record<TipoLugar, typeof Stethoscope> = {
  consultorio: Stethoscope,
  clinica: Building2,
  farmacia: Pill,
  laboratorio: FlaskConical,
};
const NOMBRE_TIPO: Record<TipoLugar, string> = {
  consultorio: 'Consultorio',
  clinica: 'Clínica',
  farmacia: 'Farmacia',
  laboratorio: 'Laboratorio',
};

const sinAcentos = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function textoMedicos(lugar: Lugar) {
  const n = lugar.medicos.length;
  if (n === 0) return null;
  const nombres = lugar.medicos.slice(0, 2).map((m) => m.nombre);
  return n <= 2 ? nombres.join(' y ') : `${nombres.join(', ')} y ${n - 2} más`;
}

/** Lugares en la web: lista a la izquierda y mapa a la derecha, enlazados entre sí. */
export default function LugaresWeb() {
  const { datos, error, recargar } = useDatos<PuntosMapa>('/mapa', 'No pudimos cargar los lugares.');
  const { width } = useWindowDimensions();
  const [q, setQ] = useState('');
  const [tipo, setTipo] = useState<TipoLugar | null>(null);
  const [ciudad, setCiudad] = useState<string | null>(null);
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [resaltado, setResaltado] = useState<string | null>(null);

  const todos = useMemo(() => (datos ? lugaresDeMapa(datos) : null), [datos]);
  const ciudades = useMemo(
    () =>
      [...new Set((todos ?? []).map((l) => l.ciudad).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b, 'es')),
    [todos],
  );
  const busqueda = sinAcentos(q.trim());
  // Sin el filtro de tipo: así cada botón puede decir cuántos hay.
  const sinTipo = useMemo(
    () =>
      (todos ?? []).filter(
        (l) =>
          (!ciudad || l.ciudad === ciudad) &&
          (!busqueda ||
            sinAcentos(`${l.titulo} ${l.sede ?? ''} ${l.direccion} ${l.medicos.map((m) => m.nombre).join(' ')}`).includes(
              busqueda,
            )),
      ),
    [todos, ciudad, busqueda],
  );
  const lugares = useMemo(() => sinTipo.filter((l) => !tipo || l.tipo === tipo), [sinTipo, tipo]);
  const cuantos = (t: TipoLugar | null) => (t ? sinTipo.filter((l) => l.tipo === t).length : sinTipo.length);

  // Con la barra lateral, por debajo de ~1100 px no caben lista y mapa lado a lado.
  const dividido = width >= 1100;
  const estrecho = width < 768;

  const elegir = (clave: string | null) => {
    setSeleccionado(clave);
    if (clave && typeof document !== 'undefined') {
      document.getElementById(`lugar-${clave}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  };

  const filtros = (
    <View style={{ gap: 12 }}>
      <View style={estilos.filaFiltros}>
        <View style={estilos.buscador}>
          <Search size={18} color={colores.tenue} strokeWidth={1.9} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Nombre, dirección o médico"
            placeholderTextColor={colores.tenue}
            accessibilityLabel="Buscar lugares"
            style={estilos.entrada}
          />
          {q ? (
            <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Borrar búsqueda" hitSlop={8}>
              <X size={18} color={colores.tenue} strokeWidth={1.9} />
            </Pressable>
          ) : null}
        </View>
        <select
          aria-label="Ciudad"
          value={ciudad ?? ''}
          onChange={(e) => setCiudad(e.target.value || null)}
          style={estiloDesplegable}>
          <option value="">Todas las ciudades</option>
          {ciudades.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </View>
      <View style={estilos.tipos} accessibilityRole="radiogroup" accessibilityLabel="Tipo de lugar">
        {TIPOS.map((t) => {
          const activo = tipo === t.tipo;
          const Icono = t.icono;
          return (
            <Pressable
              key={t.texto}
              onPress={() => setTipo(t.tipo)}
              accessibilityRole="radio"
              accessibilityState={{ checked: activo }}
              style={({ hovered }) => [
                estilos.tipo,
                activo
                  ? { backgroundColor: colores.tinta, borderColor: colores.tinta }
                  : hovered && { borderColor: colores.lineaFuerte },
              ]}>
              <Icono
                size={15}
                color={activo ? colores.sobreTinta : t.tipo ? COLOR_TIPO[t.tipo] : colores.tinta2}
                strokeWidth={2.1}
              />
              <Texto variante="etiqueta" color={activo ? colores.sobreTinta : colores.tinta}>
                {t.texto}
              </Texto>
              <Texto variante="etiqueta" color={activo ? colores.sobreTintaSuave : colores.tenue}>
                {todos ? cuantos(t.tipo) : ''}
              </Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const lista = error ? (
    <Aviso
      icono={WifiOff}
      titulo="No pudimos cargar los lugares"
      texto={error}
      accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void recargar()} />}
    />
  ) : todos === null ? (
    <Cargando />
  ) : lugares.length === 0 ? (
    <Aviso
      icono={MapPin}
      titulo={todos.length === 0 ? 'Todavía no hay lugares' : 'Sin resultados'}
      texto={
        todos.length === 0
          ? 'Aparecerán cuando haya médicos o establecimientos aprobados.'
          : 'Prueba con otro nombre, otra ciudad u otro tipo de lugar.'
      }
    />
  ) : (
    <View style={{ gap: 12 }}>
      {lugares.map((l) => (
        <TarjetaLugarMapa
          key={l.clave}
          lugar={l}
          elegido={l.clave === seleccionado}
          onElegir={() => elegir(l.clave)}
          onResaltar={(si) => setResaltado(si ? l.clave : null)}
        />
      ))}
    </View>
  );

  const resumen =
    todos === null
      ? ''
      : `${lugares.length} ${lugares.length === 1 ? 'lugar' : 'lugares'}${ciudad ? ` en ${ciudad}` : ' en Venezuela'}`;

  const mapa = (
    <MapaLugares
      lugares={todos === null ? [] : lugares}
      seleccionado={seleccionado}
      resaltado={resaltado}
      onSeleccionar={elegir}
    />
  );

  if (dividido) {
    return (
      <View style={[estilos.pagina, { paddingHorizontal: espacios.xl }]}>
        <View style={estilos.columnaLista}>
          <View style={{ gap: 4 }}>
            <Texto variante="display" accessibilityRole="header">
              Lugares
            </Texto>
            <Texto variante="cuerpoSm" color={colores.tenue}>
              {resumen}
            </Texto>
          </View>
          {filtros}
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: espacios.lg, paddingRight: 6 }}>
            {lista}
          </ScrollView>
        </View>
        <View style={{ flex: 1 }}>{mapa}</View>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={{
        paddingHorizontal: estrecho ? espacios.md : espacios.xl,
        paddingTop: estrecho ? espacios.md : 0,
        paddingBottom: espacios.xxl,
        gap: espacios.md,
      }}>
      <View style={{ gap: 4 }}>
        <Texto variante="display" accessibilityRole="header">
          Lugares
        </Texto>
        <Texto variante="cuerpoSm" color={colores.tenue}>
          {resumen}
        </Texto>
      </View>
      {filtros}
      <View style={{ height: estrecho ? 340 : 420 }}>{mapa}</View>
      {lista}
    </ScrollView>
  );
}

function TarjetaLugarMapa({
  lugar,
  elegido,
  onElegir,
  onResaltar,
}: {
  lugar: Lugar;
  elegido: boolean;
  onElegir: () => void;
  onResaltar: (si: boolean) => void;
}) {
  const Icono = ICONO_TIPO[lugar.tipo];
  const color = COLOR_TIPO[lugar.tipo];
  const medicos = textoMedicos(lugar);
  return (
    <View
      nativeID={`lugar-${lugar.clave}`}
      style={[estilos.tarjeta, elegido && { borderColor: colores.agua, backgroundColor: colores.aguaSuave }]}>
      <Pressable
        onPress={onElegir}
        onHoverIn={() => onResaltar(true)}
        onHoverOut={() => onResaltar(false)}
        onFocus={() => onResaltar(true)}
        onBlur={() => onResaltar(false)}
        accessibilityRole="button"
        accessibilityLabel={`Ver ${lugar.titulo} en el mapa`}
        accessibilityState={{ selected: elegido }}
        style={({ hovered }) => [estilos.tarjetaCuerpo, hovered && !elegido && { opacity: 0.85 }]}>
        <View style={[estilos.miniatura, { backgroundColor: `${color}14` }]}>
          <Icono size={24} color={color} strokeWidth={1.9} />
        </View>
        <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
          <Texto variante="etiqueta" color={color} style={{ textTransform: 'uppercase', letterSpacing: 0.6, fontSize: 11 }}>
            {NOMBRE_TIPO[lugar.tipo]}
            {lugar.ciudad ? ` · ${lugar.ciudad}` : ''}
          </Texto>
          <Texto variante="encabezado" numberOfLines={2}>
            {lugar.titulo}
            {lugar.sede ? (
              <Texto variante="encabezado" color={colores.tenue}>
                {` · ${lugar.sede}`}
              </Texto>
            ) : null}
          </Texto>
          <Texto variante="cuerpoSm" color={colores.tenue} numberOfLines={1}>
            {lugar.direccion}
          </Texto>
          {medicos ? (
            <Texto variante="cuerpoSm" color={colores.tinta2} numberOfLines={1}>
              {medicos}
            </Texto>
          ) : null}
        </View>
      </Pressable>
      <View style={estilos.acciones}>
        <Pressable
          onPress={() => abrirRuta(lugar.lat, lugar.lng)}
          accessibilityRole="link"
          accessibilityLabel={`Cómo llegar a ${lugar.titulo}`}
          style={({ hovered }) => [estilos.accion, estilos.accionPrincipal, hovered && { backgroundColor: colores.tintaHover }]}>
          <Navigation size={15} color={colores.sobreTinta} strokeWidth={2.1} />
          <Texto variante="etiqueta" color={colores.sobreTinta}>
            Cómo llegar
          </Texto>
        </Pressable>
        {lugar.enlace ? (
          <Pressable
            onPress={() => router.push(lugar.enlace as never)}
            accessibilityRole="link"
            style={({ hovered }) => [estilos.accion, hovered && { backgroundColor: colores.superficie2 }]}>
            <Texto variante="etiqueta" color={colores.tinta}>
              Ver ficha
            </Texto>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const estiloDesplegable = {
  minHeight: 46,
  flex: '1 1 170px',
  maxWidth: '100%',
  borderRadius: radios.completo,
  border: `1px solid ${colores.linea}`,
  backgroundColor: colores.superficie,
  color: colores.tinta,
  padding: '0 16px',
  fontFamily: fuentes.media,
  fontSize: 15,
  cursor: 'pointer',
} as const;

const estilos = StyleSheet.create({
  pagina: { flex: 1, flexDirection: 'row', gap: espacios.lg, paddingBottom: espacios.lg, minHeight: 0 },
  columnaLista: { width: 440, gap: espacios.md, minHeight: 0 },
  filaFiltros: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  buscador: {
    flexGrow: 2,
    flexBasis: 220,
    minHeight: 46,
    borderRadius: radios.completo,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  entrada: { flex: 1, minHeight: 42, ...tipografia.cuerpoSm, fontSize: 15, color: colores.tinta, outlineStyle: 'none' as never },
  tipos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tipo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: radios.completo,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
  },
  tarjeta: {
    borderRadius: radios.lg,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: colores.superficie,
    padding: 14,
    gap: 12,
    shadowColor: colores.tinta,
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  tarjetaCuerpo: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  miniatura: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  acciones: { flexDirection: 'row', gap: 8, paddingLeft: 66 },
  accion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: radios.completo,
    borderWidth: 1,
    borderColor: colores.linea,
  },
  accionPrincipal: { backgroundColor: colores.tinta, borderColor: colores.tinta },
});
