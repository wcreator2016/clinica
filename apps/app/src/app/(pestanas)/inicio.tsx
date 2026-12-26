import { router } from 'expo-router';
import { Building2, CalendarPlus, ChevronRight, House, LogIn, type LucideIcon, MapPin, Microscope, Pill, Search } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import type { MiCita } from '@/api/cliente';
import { Pantalla, Texto } from '@/componentes/base';
import { Iniciales } from '@/componentes/tarjeta-medico';
import type { Vista } from '@/datos/directorio';
import { useMisCitas } from '@/datos/mis-citas';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, estadosCita, fondoBloques } from '@/tema/tokens';
import { cuandoCorto } from '@/util/fechas';

/** `t` cambia en cada toque: así Buscar aplica el filtro aunque sea el mismo de antes. */
const irABuscar = (params: { ver?: Vista; domicilio?: '1'; foco?: '1' }) =>
  router.navigate({ pathname: '/buscar', params: { ver: 'medicos', domicilio: '', foco: '', ...params, t: String(Date.now()) } });

/** Inicio de la app: la próxima cita y los accesos principales en bloques (DESIGN.md, App móvil). */
export default function Inicio() {
  const { usuario, token } = useSesion();
  const nombre = usuario?.nombre.split(' ')[0];
  return (
    <Pantalla fondo={fondoBloques}>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        {nombre ? `Hola, ${nombre}` : '¿Qué necesitas hoy?'}
      </Texto>

      {token && usuario?.rol === 'paciente' ? (
        <ProximaCita token={token} />
      ) : !token ? (
        <Destacado
          etiqueta="Tus citas"
          titulo="Inicia sesión o crea tu cuenta"
          texto="Reserva, cambia y recibe avisos."
          icono={LogIn}
          onPress={() => router.push('/entrar')}
        />
      ) : null}

      <View style={estilos.rejilla}>
        <Bloque principal titulo="Buscar profesional" icono={Search} onPress={() => irABuscar({ foco: '1' })} />
        <Bloque titulo="A domicilio" icono={House} onPress={() => irABuscar({ domicilio: '1' })} />
        <Bloque titulo="Clínicas" icono={Building2} onPress={() => irABuscar({ ver: 'clinicas' })} />
        <Bloque titulo="Farmacias" icono={Pill} onPress={() => irABuscar({ ver: 'farmacias' })} />
        <Bloque titulo="Laboratorio e imagen" icono={Microscope} onPress={() => irABuscar({ ver: 'laboratorios' })} />
        <Bloque titulo="Cómo llegar" icono={MapPin} onPress={() => router.navigate('/mapa')} />
      </View>
    </Pantalla>
  );
}

function ProximaCita({ token }: { token: string }) {
  const { citas, ahora, error, proximas, cargar } = useMisCitas(token);
  // Una cita pasada sigue «confirmada» hasta que el profesional la cierra: aquí solo cuentan las que
  // vienen o empezaron hace menos de una hora.
  const cita: MiCita | undefined = proximas
    .filter((c) => new Date(c.inicio).getTime() > ahora - 3_600_000)
    .sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
  if (error && !citas) {
    return <Destacado etiqueta="Tus citas" titulo="No pudimos cargarlas" texto="Toca para reintentar." onPress={() => void cargar()} />;
  }
  if (!citas) return <View style={[estilos.destacado, { minHeight: 148 }]} accessibilityLabel="Cargando tu próxima cita" />;
  if (!cita) {
    return (
      <Destacado
        etiqueta="Tus citas"
        titulo="No tienes citas próximas"
        texto="Busca un profesional y elige tu hora."
        icono={CalendarPlus}
        onPress={() => irABuscar({})}
      />
    );
  }
  return (
    <Destacado
      etiqueta="Próxima cita"
      estado={estadosCita[cita.estado].etiqueta}
      titulo={cuandoCorto(cita.inicio)}
      medico={cita.medicoNombre}
      texto={cita.modalidad === 'domicilio' ? 'A domicilio' : cita.consultorioNombre}
      onPress={() => router.navigate('/citas')}
    />
  );
}

/** Bloque oscuro de arriba: lo más importante para esa persona. */
function Destacado({
  etiqueta,
  estado,
  titulo,
  medico,
  texto,
  icono: Icono,
  onPress,
}: {
  etiqueta: string;
  estado?: string;
  titulo: string;
  medico?: string;
  texto: string;
  icono?: LucideIcon;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[etiqueta, estado, titulo, medico, texto].filter(Boolean).join(', ')}
      style={({ pressed }) => [estilos.destacado, pressed && estilos.pulsado]}>
      <View style={estilos.fila}>
        <Texto variante="cuerpoSm" color={colores.sobreTintaSuave} style={{ flex: 1 }}>
          {etiqueta}
        </Texto>
        {estado ? (
          <Texto variante="cuerpoSm" color={colores.sobreTintaSuave}>
            {estado}
          </Texto>
        ) : null}
      </View>
      <Texto variante="titulo" color={colores.sobreTinta}>
        {titulo}
      </Texto>
      <View style={[estilos.fila, { marginTop: espacios.sm }]}>
        {medico ? <Iniciales nombre={medico} id={medico} tamano={40} /> : Icono ? <Icono size={20} color={colores.sobreTinta} strokeWidth={1.9} /> : null}
        <View style={{ flex: 1 }}>
          {medico ? (
            <Texto variante="encabezado" color={colores.sobreTinta} numberOfLines={1}>
              {medico}
            </Texto>
          ) : null}
          <Texto variante="cuerpoSm" color={colores.sobreTintaSuave} numberOfLines={medico ? 1 : 2}>
            {texto}
          </Texto>
        </View>
        <ChevronRight size={20} color={colores.sobreTintaSuave} strokeWidth={1.9} />
      </View>
    </Pressable>
  );
}

function Bloque({ titulo, icono: Icono, onPress, principal }: { titulo: string; icono: LucideIcon; onPress: () => void; principal?: boolean }) {
  const color = principal ? colores.sobreTinta : colores.tinta;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [estilos.bloque, principal && { backgroundColor: colores.relleno }, pressed && estilos.pulsado]}>
      <Icono size={26} color={color} strokeWidth={1.8} />
      <Texto variante="encabezado" color={color}>
        {titulo}
      </Texto>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  destacado: { backgroundColor: colores.tinta, borderRadius: 26, padding: 20, gap: 4 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  bloque: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 124,
    borderRadius: 26,
    padding: 18,
    gap: espacios.md,
    justifyContent: 'space-between',
    backgroundColor: colores.superficie,
  },
  pulsado: { opacity: 0.9, transform: [{ scale: 0.98 }] },
});
