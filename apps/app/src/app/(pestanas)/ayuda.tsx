import { router } from 'expo-router';
import { CalendarPlus, MessageCircle, Search } from 'lucide-react-native';
import { CabeceraVolver } from '@/componentes/app';
import { Pantalla } from '@/componentes/base';
import { OpcionGrande } from '@/componentes/cristal';
import { EQUIPO_ID } from '@/datos/mensajes';
import { useSesion } from '@/sesion/sesion';

const CHAT = `/conversacion/${EQUIPO_ID}`;

/** «Ayuda»: escribir a una persona del equipo y los atajos que más se buscan. */
export default function Ayuda() {
  const { token } = useSesion();
  return (
    <Pantalla>
      <CabeceraVolver titulo="Ayuda" siNoHay="/perfil" />
      <OpcionGrande
        icono={MessageCircle}
        titulo="Escribir a Sanu"
        onPress={() => (token ? router.push(CHAT as never) : router.push({ pathname: '/entrar', params: { volver: CHAT } }))}
      />
      <OpcionGrande icono={CalendarPlus} titulo="Quiero pedir una cita" onPress={() => router.push('/pedir')} />
      <OpcionGrande
        icono={Search}
        titulo="Buscar por nombre"
        onPress={() => router.navigate({ pathname: '/buscar', params: { ver: 'medicos', domicilio: '', foco: '1', t: String(Date.now()) } })}
      />
    </Pantalla>
  );
}
