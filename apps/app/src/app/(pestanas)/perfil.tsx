import { router } from 'expo-router';
import { Ambulance, ArrowRight, CalendarClock, LogOut, MapPin, MessageCircleQuestion, MessagesSquare, Moon, Stethoscope, Store, Sun, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { FilaMenu } from '@/componentes/app';
import { Boton, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { HojaCiudad } from '@/componentes/hoja-ciudad';
import { FilaNotificaciones } from '@/componentes/notificaciones';
import { EstadoCuentaMovil } from '@/componentes/medico/estado-cuenta';
import { Retrato } from '@/componentes/cristal';
import { useCiudad } from '@/datos/ciudad';
import { EQUIPO_ID } from '@/datos/mensajes';
import { useSesion } from '@/sesion/sesion';
import { elegirAspecto } from '@/tema/cambiar-aspecto';
import { Segmento } from '@/componentes/segmento';
import { crearEstilos } from '@/tema/estilos';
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
  const { usuario, token } = sesion;
  const rol = usuario?.rol;
  const paciente = !rol || rol === 'paciente';
  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        Perfil
      </Texto>
      {usuario ? (
        <Tarjeta style={estilos.persona}>
          <Retrato nombre={usuario.nombre} tamano={64} />
          <View style={{ flex: 1 }}>
            <Texto variante="subtitulo">{usuario.nombre}</Texto>
            <Texto color={colores.tenue}>{ROLES[usuario.rol]}</Texto>
          </View>
        </Tarjeta>
      ) : (
        <Tarjeta style={{ gap: espacios.md }}>
          <View style={estilos.persona}>
            <Retrato icono={UserRound} tamano={64} />
            <Texto variante="subtitulo" style={{ flex: 1 }}>
              Tu cuenta
            </Texto>
          </View>
          <Boton titulo="Entrar" icono={ArrowRight} style={{ flexDirection: 'row-reverse' }} onPress={() => router.push({ pathname: '/entrar', params: { modo: 'iniciar' } })} />
        </Tarjeta>
      )}
      {rol === 'medico' && token ? <EstadoCuentaMovil token={token} siempre /> : null}
      <Apariencia />
      <Tarjeta style={estilos.filas}>
        {paciente ? <FilaCiudad /> : null}
        <FilaNotificaciones />
        {rol === 'medico' ? <FilaMenu icono={CalendarClock} titulo="Horarios y consultorios" onPress={() => router.push('/horarios')} /> : null}
        {rol === 'negocio' ? <FilaMenu icono={Store} titulo="Mi negocio" onPress={() => router.push('/negocio')} /> : null}
        {rol === 'medico' ? <FilaMenu icono={Ambulance} titulo="Traslados y técnicos" onPress={() => router.push('/servicios')} /> : null}
        {paciente ? <FilaMenu icono={MessageCircleQuestion} titulo="Ayuda" onPress={() => router.push('/ayuda')} /> : null}
        {rol === 'medico' || rol === 'negocio' ? (
          <FilaMenu icono={MessagesSquare} titulo="Escribir a Sanu" onPress={() => router.push({ pathname: '/conversacion/[id]', params: { id: EQUIPO_ID } })} />
        ) : null}
        {rol ? null : <FilaMenu icono={Stethoscope} titulo="Sanu Pro" onPress={() => router.push('/sanu-pro')} />}
        {usuario ? <FilaMenu icono={LogOut} titulo="Cerrar sesión" final={<View />} onPress={() => void sesion.cerrar().then(() => router.replace('/'))} /> : null}
      </Tarjeta>
    </Pantalla>
  );
}

function FilaCiudad() {
  const { ciudad } = useCiudad();
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <FilaMenu icono={MapPin} titulo="Ciudad" detalle={ciudad ?? 'Elegir'} onPress={() => setAbierta(true)} />
      <HojaCiudad visible={abierta} onCerrar={() => setAbierta(false)} />
    </>
  );
}

/** Aspecto claro u oscuro. No cambia solo con la hora: a mucha gente le confundiría. */
function Apariencia() {
  return (
    <View style={{ gap: 10 }}>
      <Texto variante="encabezado" accessibilityRole="header">
        Apariencia
      </Texto>
      <Segmento
        papel="radio"
        opciones={[
          { id: 'cristal', texto: 'Claro', icono: Sun },
          { id: 'noche', texto: 'Oscuro', icono: Moon },
        ]}
        activa={ES_NOCHE ? 'noche' : 'cristal'}
        onCambio={elegirAspecto}
      />
    </View>
  );
}

const estilos = crearEstilos(() => ({
  persona: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  filas: { paddingVertical: 6 },
}));
