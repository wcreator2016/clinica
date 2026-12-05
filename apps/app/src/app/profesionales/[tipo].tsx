import { Redirect } from 'expo-router';

/** App móvil: las páginas para profesionales son solo de la web; se abre el buscador. */
export default function PaginaProfesional() {
  return <Redirect href="/buscar" />;
}
