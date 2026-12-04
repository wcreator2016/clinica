import { Redirect } from 'expo-router';

/** App móvil: sin página de presentación; se abre en el buscador, con o sin cuenta. */
export default function Inicio() {
  return <Redirect href="/buscar" />;
}
