import { router } from 'expo-router';
import { CalendarClock, MessagesSquare, Store, UserRound } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Boton, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { CiudadPacienteMovil } from '@/componentes/ciudad-paciente';
import { EstadoCuentaMovil } from '@/componentes/medico/estado-cuenta';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { EQUIPO_ID } from '@/datos/mensajes';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios } from '@/tema/tokens';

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
      <Tarjeta style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <View style={estilos.avatar}>
          <UserRound size={26} color={colores.tinta2} strokeWidth={1.9} />
        </View>
        <View style={{ flex: 1 }}>
          <Texto variante="encabezado">{sesion.usuario.nombre}</Texto>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {ROLES[sesion.usuario.rol]}
          </Texto>
        </View>
      </Tarjeta>
      {sesion.usuario.rol === 'paciente' && sesion.token ? <CiudadPacienteMovil token={sesion.token} /> : null}
      {sesion.usuario.rol === 'medico' && sesion.token ? <EstadoCuentaMovil token={sesion.token} siempre /> : null}
      {sesion.usuario.rol === 'medico' ? <Boton titulo="Horarios y consultorios" icono={CalendarClock} onPress={() => router.push('/horarios')} /> : null}
      {sesion.usuario.rol === 'negocio' ? <Boton titulo="Mi negocio" icono={Store} onPress={() => router.push('/negocio')} /> : null}
      {sesion.usuario.rol !== 'admin' ? (
        <Boton
          titulo="Escribir al equipo de Sanu"
          icono={MessagesSquare}
          variante="secundario"
          onPress={() => router.push({ pathname: '/conversacion/[id]', params: { id: EQUIPO_ID } })}
        />
      ) : null}
      <Boton
        titulo="Cerrar sesión"
        variante="secundario"
        onPress={() => void sesion.cerrar().then(() => router.replace('/'))}
      />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colores.superficie2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
