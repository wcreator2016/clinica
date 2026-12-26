import { Redirect } from 'expo-router';

/** El inicio con bloques es solo de la app: en la web la portada es «/» y el directorio, «/buscar». */
export default function InicioWeb() {
  return <Redirect href="/buscar" />;
}
