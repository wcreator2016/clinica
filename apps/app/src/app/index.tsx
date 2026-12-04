import { Redirect } from 'expo-router';
import { Cargando, Pantalla } from '@/componentes/base';
import { useSesion } from '@/sesion/sesion';

/** App móvil: sin página de presentación; con sesión va al buscador y sin ella, al acceso. */
export default function Inicio() {
  const { cargando, token } = useSesion();
  if (cargando) {
    return (
      <Pantalla>
        <Cargando />
      </Pantalla>
    );
  }
  return <Redirect href={token ? '/buscar' : '/entrar'} />;
}
