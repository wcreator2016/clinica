import { router } from 'expo-router';
import { Building2, FlaskConical, MapPin, Navigation, Pill, ScanLine, Stethoscope, WifiOff } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Aviso, Boton, Cargando, Texto } from '@/componentes/base';
import { BotonTarjeta } from '@/componentes/boton-tarjeta';
import { ChipsTipo } from '@/componentes/web/chips-tipo';
import { FiltrosDirectorio } from '@/componentes/web/filtros-directorio';
import { MapaLugares, TINTA_TIPO } from '@/componentes/web/mapa-lugares';
import { type Lugar, lugaresDeMapa, type PuntosMapa, type TipoLugar } from '@/datos/lugares';
import { useDatos } from '@/datos/usar-datos';
import { colores, espacios, fuentes, radios } from '@/tema/tokens';
import { abrirRuta } from '@/util/ruta';
import { useVentana } from '@/componentes/web/use-ventana';

const TIPOS: { tipo: TipoLugar | null; texto: string; icono: typeof Stethoscope }[] = [
  { tipo: null, texto: 'Todos', icono: MapPin },
  { tipo: 'consultorio', texto: 'Consultorios', icono: Stethoscope },
  { tipo: 'clinica', texto: 'Clínicas', icono: Building2 },
  { tipo: 'farmacia', texto: 'Farmacias', icono: Pill },
  { tipo: 'laboratorio', texto: 'Laboratorios', icono: FlaskConical },
  { tipo: 'imagen', texto: 'Rayos X y ecografía', icono: ScanLine },
];
const ICONO_TIPO: Record<TipoLugar, typeof Stethoscope> = {
  consultorio: Stethoscope,
  clinica: Building2,
  farmacia: Pill,
  laboratorio: FlaskConical,
  imagen: ScanLine,
};
const NOMBRE_TIPO: Record<TipoLugar, string> = {
  consultorio: 'Consultorio',
  clinica: 'Clínica',
  farmacia: 'Farmacia',
  laboratorio: 'Laboratorio',
  imagen: 'Centro de imagen',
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
  const { width } = useVentana();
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
      <FiltrosDirectorio
        q={q}
        onQ={setQ}
        placeholder="Nombre, dirección o médico"
        etiquetaBusqueda="Buscar lugares"
        especialidades={null}
        especialidad={null}
        onEspecialidad={() => {}}
        ciudades={ciudades}
        ciudad={ciudad}
        onCiudad={setCiudad}
        estrecho={estrecho || dividido}
      />
      <ChipsTipo
        etiqueta="Tipo de lugar"
        valor={tipo}
        onCambiar={setTipo}
        opciones={TIPOS.map((t) => ({
          valor: t.tipo,
          texto: t.texto,
          icono: t.icono,
          color: t.tipo ? TINTA_TIPO[t.tipo] : colores.tinta2,
          cuantos: todos ? cuantos(t.tipo) : null,
        }))}
      />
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
          ? 'Prueba más tarde.'
          : 'Prueba con otra búsqueda.'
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
  const color = TINTA_TIPO[lugar.tipo];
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
        <BotonTarjeta
          texto="Cómo llegar"
          claro={Boolean(lugar.enlace)}
          icono={Navigation}
          onPress={() => abrirRuta(lugar.lat, lugar.lng)}
        />
        {lugar.enlace ? (
          <BotonTarjeta texto="Ver ficha" icono={Icono} onPress={() => router.push(lugar.enlace as never)} />
        ) : null}
      </View>
      {/* Un consultorio compartido no tiene ficha propia: se abre la de cada médico. */}
      {!lugar.enlace && lugar.medicos.length > 0 ? (
        <View style={estilos.medicos}>
          {lugar.medicos.map((m) => (
            <Pressable
              key={m.medicoId}
              onPress={() => router.push({ pathname: '/medico/[id]', params: { id: m.medicoId } })}
              accessibilityRole="link"
              accessibilityLabel={`Ver ficha de ${m.nombre}`}
              style={({ hovered }) => [estilos.medico, hovered && { borderColor: colores.lineaFuerte }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Texto variante="cuerpoSm" numberOfLines={1} style={{ fontFamily: fuentes.semi }}>
                  {m.nombre}
                </Texto>
                <Texto variante="etiqueta" color={colores.tenue} numberOfLines={1}>
                  {m.especialidades.join(', ') || m.profesion}
                </Texto>
              </View>
              <Texto variante="etiqueta" color={colores.aguaTexto}>
                Ver ficha
              </Texto>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  pagina: { flex: 1, flexDirection: 'row', gap: espacios.lg, paddingBottom: espacios.lg, minHeight: 0 },
  columnaLista: { width: 440, gap: espacios.md, minHeight: 0 },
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
  acciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingLeft: 66 },
  medicos: { gap: 8, paddingLeft: 66 },
  medico: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radios.sm,
    borderWidth: 1,
    borderColor: colores.linea,
  },
});
