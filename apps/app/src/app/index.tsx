import { Redirect } from 'expo-router';
import { Cargando, Pantalla } from '@/componentes/base';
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
  return <Redirect href={rol === 'medico' ? '/agenda' : !rol || rol === 'paciente' ? '/inicio' : '/buscar'} />;
}
