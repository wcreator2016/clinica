import { Redirect } from 'expo-router';

/** App: al equipo se le escribe desde Ayuda. La página de contacto es de la web. */
export default function Contacto() {
  return <Redirect href="/ayuda" />;
}
