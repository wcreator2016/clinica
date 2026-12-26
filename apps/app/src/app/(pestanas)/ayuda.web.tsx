import { Redirect } from 'expo-router';

/** Pantalla solo de la app: en la web se reserva desde el directorio. */
export default function SoloEnLaApp() {
  return <Redirect href="/buscar" />;
}
