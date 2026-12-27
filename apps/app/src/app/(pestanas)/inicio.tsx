import { Redirect, router } from 'expo-router';
import { Ambulance, ArrowRight, CalendarPlus, ChevronDown, Hospital, House, Inbox, type LucideIcon, MapPin, Microscope, Moon, Pill, Search, Sun } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { MedicoListado, MiCita } from '@/api/cliente';
import { Cuenta } from '@/componentes/app';
import { Boton, Pantalla, Texto } from '@/componentes/base';
import { BotonRedondo, Pase, TINTA_PASE } from '@/componentes/cristal';
import { HojaCiudad } from '@/componentes/hoja-ciudad';
import { MarcaSanu } from '@/componentes/marca-sanu';
import { PlanoVivo } from '@/componentes/plano-vivo';
import { useCiudad } from '@/datos/ciudad';
import type { Vista } from '@/datos/directorio';
import { useInventario } from '@/datos/inventario';
import { contarLugares, type PuntosMapa } from '@/datos/lugares';
import { useNoLeidos } from '@/datos/mensajes';
import { useMisCitas } from '@/datos/mis-citas';
import { conParametros, useDatos } from '@/datos/usar-datos';
import { useSesion } from '@/sesion/sesion';
import { elegirAspecto } from '@/tema/aspecto';
import { bordeVidrio, colores, ES_NOCHE, estadosCita, fuentes, verde } from '@/tema/tokens';
import { claveDia, diaHablado, horaHablada } from '@/util/fechas';

/** `t` cambia en cada toque: así Buscar aplica el filtro aunque sea el mismo de antes. */
const irABuscar = (ver: Vista, extra: { domicilio?: string; foco?: string } = {}) =>
  router.navigate({ pathname: '/buscar', params: { ver, domicilio: '', foco: '', ...extra, t: String(Date.now()) } });

/** Inicio de la app: pedir cita, buscar y los accesos en bloques (DESIGN.md, App móvil). */
export default function Inicio() {
  const { usuario } = useSesion();
  // Este inicio es de los pacientes: a los demás, «Volver» los lleva a lo suyo.
  if (usuario?.rol === 'medico') return <Redirect href="/agenda" />;
  if (usuario?.rol === 'negocio') return <Redirect href="/perfil" />;
  return <InicioPaciente />;
}

function InicioPaciente() {
  const { token, usuario } = useSesion();
  const { ciudad } = useCiudad();
  const [eligiendo, setEligiendo] = useState(false);
  const noLeidos = useNoLeidos(token);
  const sinLeer = noLeidos.mensajes + noLeidos.avisos;
  const inventario = useInventario();
  const mapa = useDatos<PuntosMapa>('/mapa');
  const medicos = useDatos<MedicoListado[]>(conParametros('/medicos', { ciudad }));
  // Las cifras son un extra: si no llegan, los bloques salen sin número.
  const n = useMemo(() => (mapa.datos ? contarLugares(mapa.datos, ciudad) : null), [mapa.datos, ciudad]);
  const hoy = claveDia(new Date().toISOString());
  const deHoy = new Set(medicos.datos?.filter((m) => m.proximaHora && claveDia(m.proximaHora.inicio) === hoy).map((m) => m.medicoId)).size;

  return (
    <Pantalla>
      <View style={estilos.cabecera}>
        <MarcaSanu tamano={32} />
        <Pressable
          onPress={() => setEligiendo(true)}
          accessibilityRole="button"
          accessibilityLabel={ciudad ? `Estás en ${ciudad}. Cambiar de ciudad` : 'Elegir tu ciudad'}
          style={({ pressed }) => [estilos.ciudad, pressed && { opacity: 0.7 }]}>
          <MapPin size={18} color={colores.tinta} strokeWidth={2.1} />
          <Texto style={{ fontFamily: fuentes.semi, flexShrink: 1 }} numberOfLines={1}>
            {ciudad ?? 'Tu ciudad'}
          </Texto>
          <ChevronDown size={18} color={colores.tenue} strokeWidth={2.2} />
        </Pressable>
        <View style={{ flex: 1 }} />
        {token ? (
          <View>
            <BotonRedondo icono={Inbox} etiqueta={sinLeer > 0 ? `Mensajes, ${sinLeer} sin leer` : 'Mensajes'} onPress={() => router.navigate('/avisos')} />
            {sinLeer > 0 ? (
              <View style={estilos.sinLeer} pointerEvents="none">
                <Cuenta n={sinLeer} />
              </View>
            ) : null}
          </View>
        ) : null}
        <BotonRedondo
          icono={ES_NOCHE ? Sun : Moon}
          etiqueta={ES_NOCHE ? 'Usar colores claros' : 'Usar colores oscuros'}
          onPress={() => void elegirAspecto(ES_NOCHE ? 'cristal' : 'noche')}
        />
      </View>

      <View style={{ gap: 8 }}>
        {deHoy > 0 ? (
          <View style={estilos.hoy} accessible accessibilityLabel={deHoy === 1 ? 'Un profesional con hora hoy' : `${deHoy} profesionales con hora hoy`}>
            <View style={estilos.punto} />
            <Texto variante="cuerpoSm" color={verde.texto} style={{ fontFamily: fuentes.semi }}>
              {deHoy} hoy
            </Texto>
          </View>
        ) : null}
        <Texto variante="display" accessibilityRole="header">
          Tu médico, ahora.
        </Texto>
      </View>

      <Pressable
        onPress={() => irABuscar('medicos', { foco: '1' })}
        accessibilityRole="search"
        accessibilityLabel="Buscar médico o lugar"
        style={({ pressed }) => [estilos.buscador, pressed && { opacity: 0.7 }]}>
        <Search size={24} color={colores.tinta} strokeWidth={2.1} />
        <Texto color={colores.tenue}>Buscar médico o lugar</Texto>
      </Pressable>

      {token && usuario?.rol === 'paciente' ? <ProximaCita token={token} /> : null}

      <Pase onPress={() => router.push('/pedir')} etiqueta="Pedir cita" style={estilos.pedir}>
        <CalendarPlus size={30} color={TINTA_PASE} strokeWidth={2} />
        <Texto variante="titulo" color={TINTA_PASE} style={{ flex: 1 }}>
          Pedir cita
        </Texto>
        <ArrowRight size={28} color={TINTA_PASE} strokeWidth={2.2} />
      </Pase>

      <View style={estilos.fila}>
        <Pressable
          onPress={() => router.navigate('/mapa')}
          accessibilityRole="button"
          accessibilityLabel={n?.todos ? `Mapa, ${n.todos} lugares` : 'Mapa'}
          style={({ pressed }) => [estilos.bloque, estilos.mapa, pressed && estilos.pulsado]}>
          <PlanoVivo style={{ flex: 1 }} tamanoPin={13} />
          <View style={estilos.pieMapa}>
            <Rotulo titulo="Mapa" n={n?.todos} />
          </View>
        </Pressable>
        <View style={{ flex: 1, gap: 12 }}>
          <Bloque titulo="Farmacias" n={n?.farmacias} icono={Pill} onPress={() => irABuscar('farmacias')} />
          <Bloque titulo="Clínicas" n={n?.clinicas} icono={Hospital} onPress={() => irABuscar('clinicas')} />
        </View>
      </View>
      <View style={estilos.fila}>
        <Bloque titulo="Exámenes" n={n?.examenes} icono={Microscope} onPress={() => irABuscar('laboratorios')} />
        {inventario.domicilio ? <Bloque titulo="A domicilio" icono={House} onPress={() => irABuscar('medicos', { domicilio: '1' })} /> : null}
      </View>
      <Boton titulo="Traslados y técnicos" icono={Ambulance} variante="secundario" onPress={() => router.push('/servicios')} />

      <HojaCiudad visible={eligiendo} onCerrar={() => setEligiendo(false)} />
    </Pantalla>
  );
}

function Rotulo({ titulo, n }: { titulo: string; n?: number }) {
  return (
    <Texto variante="encabezado" numberOfLines={1} adjustsFontSizeToFit>
      {titulo}
      {n ? <Texto color={colores.tenue} style={{ fontVariant: ['tabular-nums'] }}>{`  ${n}`}</Texto> : null}
    </Texto>
  );
}

function Bloque({ titulo, n, icono: Icono, onPress }: { titulo: string; n?: number; icono: LucideIcon; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={n ? `${titulo}, ${n}` : titulo}
      style={({ pressed }) => [estilos.bloque, estilos.chico, pressed && estilos.pulsado]}>
      <Icono size={26} color={colores.aguaTexto} strokeWidth={2} />
      <Rotulo titulo={titulo} n={n} />
    </Pressable>
  );
}

/** La próxima cita, si la hay: dentro, el detalle. Sin citas no ocupa sitio. */
function ProximaCita({ token }: { token: string }) {
  const { citas, error, proximas, cargar } = useMisCitas(token);
  if (error && !citas) return <Boton titulo="Ver mi próxima cita" variante="secundario" onPress={() => void cargar()} />;
  const cita: MiCita | undefined = [...proximas].sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
  if (!cita) return null;
  const h = horaHablada(cita.inicio);
  const dia = diaHablado(cita.inicio);
  const lugar = cita.modalidad === 'domicilio' ? 'En tu casa' : cita.consultorioNombre;
  const e = estadosCita[cita.estado];
  return (
    <Pressable
      onPress={() => router.navigate('/citas')}
      accessibilityRole="button"
      accessibilityLabel={['Tu próxima cita', e.etiqueta, dia, `${h.reloj} ${h.parte}`, cita.medicoNombre, lugar].filter(Boolean).join(', ')}
      style={({ pressed }) => [estilos.bloque, { padding: 18, gap: 4 }, pressed && estilos.pulsado]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Texto variante="cuerpoSm" color={colores.tenue} style={{ flex: 1 }}>
          Tu próxima cita
        </Texto>
        <View style={{ backgroundColor: e.fondo, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 3 }}>
          <Texto variante="etiqueta" color={e.texto}>
            {e.etiqueta}
          </Texto>
        </View>
      </View>
      <Texto variante="subtitulo">
        {dia}, {h.reloj} {h.parte}
      </Texto>
      <Texto color={colores.tinta2} numberOfLines={1}>
        {cita.medicoNombre}
      </Texto>
    </Pressable>
  );
}

const pieza = { borderWidth: 1, borderColor: bordeVidrio, backgroundColor: colores.superficie } as const;
const estilos = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ciudad: { ...pieza, flexDirection: 'row', alignItems: 'center', gap: 6, height: 48, paddingHorizontal: 14, borderRadius: 24, flexShrink: 1 },
  sinLeer: { position: 'absolute', top: -6, right: -6 },
  hoy: { flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 16, backgroundColor: verde.fondo },
  punto: { width: 9, height: 9, borderRadius: 5, backgroundColor: verde.punto },
  buscador: { ...pieza, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 18, borderRadius: 29 },
  pedir: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 92 },
  fila: { flexDirection: 'row', gap: 12 },
  bloque: { ...pieza, borderRadius: 24, overflow: 'hidden' },
  mapa: { flex: 1, minHeight: 204 },
  pieMapa: { paddingHorizontal: 16, paddingVertical: 12 },
  chico: { flex: 1, minHeight: 96, padding: 16, justifyContent: 'space-between', gap: 10 },
  pulsado: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
