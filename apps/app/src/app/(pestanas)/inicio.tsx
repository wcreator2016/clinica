import { Redirect, router } from 'expo-router';
import { Ambulance, CalendarPlus, Hospital, Inbox, LogIn, MapPinned, Microscope, Pill, Stethoscope, UserRound } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import type { MiCita } from '@/api/cliente';
import { Boton, Pantalla, Texto } from '@/componentes/base';
import { Acceso, Pase, TINTA_PASE } from '@/componentes/cristal';
import type { Vista } from '@/datos/directorio';
import { useNoLeidos } from '@/datos/mensajes';
import { useMisCitas } from '@/datos/mis-citas';
import { useSesion } from '@/sesion/sesion';
import { espacios, estadosCita } from '@/tema/tokens';
import { diaHablado, horaHablada, saludo } from '@/util/fechas';

/** `t` cambia en cada toque: así Buscar aplica el filtro aunque sea el mismo de antes. */
const irABuscar = (ver: Vista) => router.navigate({ pathname: '/buscar', params: { ver, domicilio: '', foco: '', t: String(Date.now()) } });

/** Inicio de la app: la próxima cita, un botón grande para pedir otra y los accesos (DESIGN.md, App móvil). */
export default function Inicio() {
  const { usuario, token } = useSesion();
  const nombre = usuario?.nombre.split(' ')[0];
  const noLeidos = useNoLeidos(token);
  // Este inicio es de los pacientes: a los demás, «Volver» los lleva a lo suyo.
  if (usuario?.rol === 'medico') return <Redirect href="/agenda" />;
  if (usuario?.rol === 'negocio') return <Redirect href="/perfil" />;
  return (
    <Pantalla>
      <Texto variante="subtitulo" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        {nombre ? `${saludo()}, ${nombre}` : saludo()}
      </Texto>

      {token && usuario?.rol === 'paciente' ? (
        <ProximaCita token={token} />
      ) : !token ? (
        <PaseTexto titulo="Tu médico, sin vueltas" texto="Elige con quién, a qué hora, y te decimos cómo llegar." />
      ) : null}

      <Boton titulo="Pedir cita" icono={CalendarPlus} onPress={() => router.push('/pedir')} style={estilos.principal} />
      {!token ? <Boton titulo="Entrar a mi cuenta" icono={LogIn} variante="secundario" onPress={() => router.push('/entrar')} /> : null}

      <View style={estilos.rejilla}>
        <Acceso titulo="Farmacias" icono={Pill} onPress={() => irABuscar('farmacias')} />
        <Acceso titulo="Clínicas" icono={Hospital} onPress={() => irABuscar('clinicas')} />
        <Acceso titulo="Exámenes" icono={Microscope} onPress={() => irABuscar('laboratorios')} />
        <Acceso titulo="Mapa" icono={MapPinned} onPress={() => router.navigate('/mapa')} />
        <Acceso titulo="Traslados" icono={Ambulance} onPress={() => router.push('/servicios')} />
        {token ? (
          <>
            <Acceso titulo="Mensajes" icono={Inbox} cuenta={noLeidos.mensajes + noLeidos.avisos} onPress={() => router.navigate('/avisos')} />
            <Acceso titulo="Mi perfil" icono={UserRound} onPress={() => router.navigate('/perfil')} />
          </>
        ) : null}
      </View>
    </Pantalla>
  );
}

function ProximaCita({ token }: { token: string }) {
  const { citas, error, proximas, cargar } = useMisCitas(token);
  const cita: MiCita | undefined = [...proximas].sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
  if (error && !citas) return <PaseTexto titulo="No pudimos ver tus citas" texto="Toca aquí para intentarlo otra vez." onPress={() => void cargar()} />;
  if (!citas) return <View style={{ minHeight: 230 }} accessibilityLabel="Cargando tu próxima cita" />;
  if (!cita) return <PaseTexto titulo="No tienes citas" texto="Cuando pidas una, la verás aquí." />;
  const h = horaHablada(cita.inicio);
  const dia = diaHablado(cita.inicio);
  const lugar = cita.modalidad === 'domicilio' ? 'En tu casa' : cita.consultorioNombre;
  const estado = cita.estado === 'confirmada' ? null : estadosCita[cita.estado].etiqueta;
  return (
    <Pase
      onPress={() => router.navigate('/citas')}
      etiqueta={['Tu próxima cita', estado, dia, `${h.reloj} ${h.parte}`, cita.medicoNombre, lugar].filter(Boolean).join(', ')}>
      <View style={estilos.fila}>
        <Texto variante="cuerpo" color={TINTA_PASE} style={{ flex: 1 }}>
          {estado ? `Tu próxima cita: ${estado.toLowerCase()}` : 'Tu próxima cita'}
        </Texto>
        <Stethoscope size={34} color={TINTA_PASE} strokeWidth={2} />
      </View>
      <Texto variante="display" color={TINTA_PASE} style={estilos.dia} numberOfLines={1} adjustsFontSizeToFit>
        {dia}
      </Texto>
      <Texto variante="titulo" color={TINTA_PASE}>
        {h.reloj} {h.parte}
      </Texto>
      <Texto variante="cuerpo" color={TINTA_PASE} style={{ marginTop: 12 }}>
        {cita.medicoNombre}
      </Texto>
      <Texto variante="cuerpoSm" color={TINTA_PASE}>
        {lugar}
      </Texto>
    </Pase>
  );
}

function PaseTexto({ titulo, texto, onPress }: { titulo: string; texto: string; onPress?: () => void }) {
  return (
    <Pase onPress={onPress} etiqueta={`${titulo}. ${texto}`} style={{ gap: 8, minHeight: 170, justifyContent: 'flex-end' }}>
      <Texto variante="display" color={TINTA_PASE}>
        {titulo}
      </Texto>
      <Texto variante="cuerpo" color={TINTA_PASE}>
        {texto}
      </Texto>
    </Pase>
  );
}

const estilos = StyleSheet.create({
  principal: { minHeight: 90, borderRadius: 34 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dia: { fontSize: 54, lineHeight: 60, letterSpacing: -1.2, marginTop: 18 },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
