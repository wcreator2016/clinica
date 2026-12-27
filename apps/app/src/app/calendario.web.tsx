import { Redirect } from 'expo-router';

/** Pantalla solo de la app: en la web, el calendario está en Horarios. */
export default function SoloEnLaApp() {
  return <Redirect href="/horarios" />;
}
