import { Redirect, router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ambulance, ChevronDown, Hospital, House, Inbox, MapPin, Microscope, Moon, Pill, Search, Sun } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MedicoListado, MiCita } from '@/api/cliente';
import { Cuenta } from '@/componentes/app';
import { Boton, Pantalla, Texto } from '@/componentes/base';
import { BotonRedondo, SOBRE_AZUL } from '@/componentes/cristal';
import { HojaCiudad } from '@/componentes/hoja-ciudad';
import { MarcaSanu } from '@/componentes/marca-sanu';
import { CabeceraAzul, MapaGrande, PedirCita, TarjetaServicio } from '@/componentes/portada-inicio';
import { useCiudad } from '@/datos/ciudad';
import { conHoraHoy, type Vista } from '@/datos/directorio';
import { useInventario } from '@/datos/inventario';
import { contarLugares, type PuntosMapa } from '@/datos/lugares';
import { useNoLeidos } from '@/datos/mensajes';
import { useMisCitas } from '@/datos/mis-citas';
import { conParametros, useDatos } from '@/datos/usar-datos';
import { useSesion } from '@/sesion/sesion';
import { elegirAspecto } from '@/tema/cambiar-aspecto';
import { Tocable } from '@/componentes/tocable';
import { crearEstilos } from '@/tema/estilos';
import { bordeVidrio, colores, ES_NOCHE, estadosCita, fuentes } from '@/tema/tokens';
import { diaHablado, horaHablada } from '@/util/fechas';

/** `t` cambia en cada toque: así Buscar aplica el filtro aunque sea el mismo de antes. */
const irABuscar = (ver: Vista, extra: { domicilio?: string; foco?: string } = {}) =>
  router.navigate({ pathname: '/buscar', params: { ver, domicilio: '', foco: '', ...extra, t: String(Date.now()) } });

/** Lo que ocupa todo menos el mapa: cabecera, servicios, 36 puntos de «Traslados» y la barra. */
const OCUPADO = 594;

/** Inicio de la app: cabecera azul para pedir cita y buscar, el mapa y los servicios a color (DESIGN.md, App móvil). */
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
  const enfocada = useIsFocused();
  const { height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  // En los teléfonos altos crece el mapa; en todos, «Traslados» asoma sobre la barra para que se vea que hay más abajo.
  const altoMapa = Math.min(240, Math.max(140, height - top - Math.max(bottom, 6) - OCUPADO));

  return (
    <>
      {enfocada ? <StatusBar style="light" /> : null}
      <Pantalla
        cabecera={
          <CabeceraAzul>
            <View style={estilos.fila}>
              <MarcaSanu tamano={34} variante="sobreAzul" />
              <Tocable
                onPress={() => setEligiendo(true)}
                accessibilityRole="button"
                accessibilityLabel={ciudad ? `Estás en ${ciudad}. Cambiar de ciudad` : 'Elegir tu ciudad'}
                style={[estilos.ciudad, SOBRE_AZUL]}>
                <MapPin size={18} color="#FFFFFF" strokeWidth={2.1} />
                <Texto color="#FFFFFF" style={{ fontFamily: fuentes.semi, flexShrink: 1 }} numberOfLines={1} adjustsFontSizeToFit>
                  {ciudad ?? 'Tu ciudad'}
                </Texto>
                <ChevronDown size={18} color="#FFFFFF" strokeWidth={2.2} />
              </Tocable>
              <View style={{ flex: 1 }} />
              {token ? (
                <View>
                  <BotonRedondo sobreAzul icono={Inbox} etiqueta={sinLeer > 0 ? `Mensajes, ${sinLeer} sin leer` : 'Mensajes'} onPress={() => router.navigate('/avisos')} />
                  {sinLeer > 0 ? (
                    <View style={estilos.sinLeer} pointerEvents="none">
                      <Cuenta n={sinLeer} invertida />
                    </View>
                  ) : null}
                </View>
              ) : null}
              <BotonRedondo
                sobreAzul
                icono={ES_NOCHE ? Sun : Moon}
                etiqueta={ES_NOCHE ? 'Usar colores claros' : 'Usar colores oscuros'}
                onPress={() => elegirAspecto(ES_NOCHE ? 'cristal' : 'noche')}
              />
            </View>
            <Texto variante="display" color="#FFFFFF" accessibilityRole="header">
              Tu médico, ahora.
            </Texto>
            <Tocable
              onPress={() => irABuscar('medicos', { foco: '1' })}
              accessibilityRole="search"
              accessibilityLabel="Buscar médico o lugar"
              style={estilos.buscador}>
              <Search size={24} color="#0D1017" strokeWidth={2.1} />
              <Texto color="#525B6C" numberOfLines={1} style={{ flexShrink: 1 }}>
                Buscar médico o lugar
              </Texto>
            </Tocable>
            <PedirCita hoy={conHoraHoy(medicos.datos)} onPress={() => router.push('/pedir')} />
          </CabeceraAzul>
        }>
        <View style={{ gap: 10 }}>
          {token && usuario?.rol === 'paciente' ? <ProximaCita token={token} /> : null}
          <MapaGrande n={n?.todos} alto={altoMapa} onPress={() => router.navigate('/mapa')} />
          <View style={estilos.fila}>
            <TarjetaServicio servicio="farmacias" titulo="Farmacias" n={n?.farmacias} icono={Pill} onPress={() => irABuscar('farmacias')} />
            <TarjetaServicio servicio="clinicas" titulo="Clínicas" n={n?.clinicas} icono={Hospital} onPress={() => irABuscar('clinicas')} />
          </View>
          <View style={estilos.fila}>
            <TarjetaServicio servicio="examenes" titulo="Exámenes" n={n?.examenes} icono={Microscope} onPress={() => irABuscar('laboratorios')} />
            {inventario.domicilio ? (
              <TarjetaServicio servicio="domicilio" titulo="A domicilio" icono={House} onPress={() => irABuscar('medicos', { domicilio: '1' })} />
            ) : null}
          </View>
          <TarjetaServicio ancha servicio="traslados" titulo="Traslados y técnicos" icono={Ambulance} onPress={() => router.push('/servicios')} />
        </View>

        <HojaCiudad visible={eligiendo} onCerrar={() => setEligiendo(false)} />
      </Pantalla>
    </>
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
    <Tocable
      onPress={() => router.navigate('/citas')}
      accessibilityRole="button"
      accessibilityLabel={['Tu próxima cita', e.etiqueta, dia, `${h.reloj} ${h.parte}`, cita.medicoNombre, lugar].filter(Boolean).join(', ')}
      style={estilos.cita}>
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
    </Tocable>
  );
}

const estilos = crearEstilos(() => ({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ciudad: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 48, paddingHorizontal: 14, borderRadius: 24, borderWidth: 1, flexShrink: 1 },
  sinLeer: { position: 'absolute', top: -6, right: -6 },
  buscador: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 18, borderRadius: 28, backgroundColor: '#FFFFFF' },
  cita: { padding: 18, gap: 4, borderRadius: 24, borderWidth: 1, borderColor: bordeVidrio, backgroundColor: colores.superficie },
}));
