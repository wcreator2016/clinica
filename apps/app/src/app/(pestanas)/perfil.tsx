import { router } from 'expo-router';
import { Ambulance, CalendarClock, LogOut, MessagesSquare, Moon, Store, Sun } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { FilaMenu } from '@/componentes/app';
import { Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { CiudadPacienteMovil } from '@/componentes/ciudad-paciente';
import { FilaNotificaciones } from '@/componentes/notificaciones';
import { EstadoCuentaMovil } from '@/componentes/medico/estado-cuenta';
import { Retrato } from '@/componentes/cristal';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { EQUIPO_ID } from '@/datos/mensajes';
import { useSesion } from '@/sesion/sesion';
import { elegirAspecto } from '@/tema/aspecto';
import { colores, ES_NOCHE, espacios } from '@/tema/tokens';

const ROLES = { paciente: 'Paciente', medico: 'Médico', admin: 'Administrador', negocio: 'Negocio' } as const;

export default function Perfil() {
  const sesion = useSesion();
  if (sesion.cargando) {
    return (
      <Pantalla>
        <Cargando />
      </Pantalla>
    );
  }
  // Invitación dentro de la pestaña, como en Mis citas: un `Redirect` a /entrar reemplaza las pestañas
  // y deja sin salida («atrás» cierra la app).
  if (!sesion.usuario) return <RequiereSesion titulo="Perfil">{() => null}</RequiereSesion>;
  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        Perfil
      </Texto>
      <View style={estilos.persona}>
        <Retrato nombre={sesion.usuario.nombre} tamano={84} />
        <View style={{ flex: 1, gap: 2 }}>
          <Texto variante="subtitulo">{sesion.usuario.nombre}</Texto>
          <Texto variante="cuerpo" color={colores.tenue}>
            {ROLES[sesion.usuario.rol]}
          </Texto>
        </View>
      </View>
      {sesion.usuario.rol === 'medico' && sesion.token ? <EstadoCuentaMovil token={sesion.token} siempre /> : null}
      <ColoresApp />
      <View>
        {sesion.usuario.rol === 'paciente' && sesion.token ? <CiudadPacienteMovil token={sesion.token} /> : null}
        <FilaNotificaciones />
        {sesion.usuario.rol === 'medico' ? (
          <FilaMenu icono={CalendarClock} titulo="Horarios y consultorios" detalle="Cuándo y dónde atiendes" onPress={() => router.push('/horarios')} />
        ) : null}
        {sesion.usuario.rol === 'negocio' ? (
          <FilaMenu icono={Store} titulo="Mi negocio" detalle="Tu ficha y el estado de tu cuenta" onPress={() => router.push('/negocio')} />
        ) : null}
        {sesion.usuario.rol === 'medico' ? (
          <FilaMenu icono={Ambulance} titulo="Traslados y técnicos" detalle="Pide una ambulancia o quien repare un equipo" onPress={() => router.push('/servicios')} />
        ) : null}
        {sesion.usuario.rol !== 'admin' ? (
          <FilaMenu
            icono={MessagesSquare}
            titulo="Escribir al equipo de Sanu"
            detalle="Dudas, problemas o sugerencias"
            onPress={() => router.push({ pathname: '/conversacion/[id]', params: { id: EQUIPO_ID } })}
          />
        ) : null}
        <FilaMenu icono={LogOut} titulo="Cerrar sesión" final={<View />} onPress={() => void sesion.cerrar().then(() => router.replace('/'))} />
      </View>
    </Pantalla>
  );
}

/** Aspecto claro u oscuro. No cambia solo con la hora: a mucha gente le confundiría. */
function ColoresApp() {
  return (
    <View style={{ gap: 10 }}>
      <Texto variante="encabezado" accessibilityRole="header">
        Colores de la app
      </Texto>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Boton
          titulo="Claro"
          icono={Sun}
          variante={ES_NOCHE ? 'secundario' : 'primario'}
          style={{ flex: 1 }}
          etiquetaAccesible={ES_NOCHE ? 'Usar colores claros' : 'Colores claros, puestos'}
          onPress={() => (ES_NOCHE ? void elegirAspecto('cristal') : undefined)}
        />
        <Boton
          titulo="Oscuro"
          icono={Moon}
          variante={ES_NOCHE ? 'primario' : 'secundario'}
          style={{ flex: 1 }}
          etiquetaAccesible={ES_NOCHE ? 'Colores oscuros, puestos' : 'Usar colores oscuros'}
          onPress={() => (ES_NOCHE ? undefined : void elegirAspecto('noche'))}
        />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  persona: { flexDirection: 'row', gap: 16, alignItems: 'center', paddingVertical: espacios.sm },
});
