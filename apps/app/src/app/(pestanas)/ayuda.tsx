import { router } from 'expo-router';
import { CalendarPlus, MessageCircle, MoonStar, Search, UserRound } from 'lucide-react-native';
import { Pantalla, Texto } from '@/componentes/base';
import { OpcionGrande } from '@/componentes/cristal';
import { EQUIPO_ID } from '@/datos/mensajes';
import { useSesion } from '@/sesion/sesion';
import { espacios } from '@/tema/tokens';

const CHAT = `/conversacion/${EQUIPO_ID}`;

/** «Ayuda»: escribir a una persona del equipo y los atajos que más se buscan. */
export default function Ayuda() {
  const { token } = useSesion();
  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        ¿En qué te ayudamos?
      </Texto>
      <OpcionGrande
        icono={MessageCircle}
        titulo="Escribir a Sanu"
        detalle={token ? 'Te responde una persona de nuestro equipo.' : 'Primero entra a tu cuenta.'}
        onPress={() => (token ? router.push(CHAT as never) : router.push({ pathname: '/entrar', params: { volver: CHAT } }))}
      />
      <OpcionGrande icono={CalendarPlus} titulo="Quiero pedir una cita" detalle="Te llevamos paso a paso." onPress={() => router.push('/pedir')} />
      <OpcionGrande
        icono={Search}
        titulo="Buscar por nombre"
        detalle="Si ya sabes qué médico o lugar quieres."
        onPress={() => router.navigate({ pathname: '/buscar', params: { ver: 'medicos', domicilio: '', foco: '1', t: String(Date.now()) } })}
      />
      <OpcionGrande icono={MoonStar} titulo="Cambiar los colores" detalle="Fondo claro u oscuro." onPress={() => router.navigate('/perfil')} />
      <OpcionGrande icono={UserRound} titulo="Mi perfil" detalle="Tu ciudad, tus avisos y tu cuenta." onPress={() => router.navigate('/perfil')} />
    </Pantalla>
  );
}
