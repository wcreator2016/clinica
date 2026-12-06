import { Redirect } from 'expo-router';

/** App móvil: la página de planes es solo de la web; se abre el buscador. */
export default function PaginaPlanes() {
  return <Redirect href="/buscar" />;
}
