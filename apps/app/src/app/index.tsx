import { Redirect } from 'expo-router';
import { Cargando, Pantalla } from '@/componentes/base';
import { leerPreferencia } from '@/datos/preferencias';
import { useSesion } from '@/sesion/sesion';

/** App móvil: sin página de presentación. El médico abre en su Agenda; los negocios, en Buscar; el resto, en Inicio. */
export default function Entrada() {
  const { cargando, usuario } = useSesion();
  if (cargando) {
    return (
      <Pantalla>
        <Cargando />
      </Pantalla>
    );
  }
  const rol = usuario?.rol;
  // La primera vez, el registro; después de «Explorar sin cuenta», directo a Inicio.
  if (!rol && !leerPreferencia('entrada')) return <Redirect href="/entrar" />;
  return <Redirect href={rol === 'medico' ? '/agenda' : !rol || rol === 'paciente' ? '/inicio' : '/buscar'} />;
}
