import {
  Urbanist_500Medium,
  Urbanist_600SemiBold,
  Urbanist_700Bold,
  useFonts,
} from '@expo-google-fonts/urbanist';
import { Redirect, Slot, usePathname } from 'expo-router';
import { maybeCompleteAuthSession } from 'expo-web-browser';
import { View } from 'react-native';
import { Cargando } from '@/componentes/base';
import { MarcoWeb } from '@/componentes/web/marco';
import { SelectorPaleta } from '@/componentes/web/selector-paleta';
import { esRutaPublica } from '@/sesion/rutas';
import { ProveedorSesion, useSesion } from '@/sesion/sesion';
import { colores } from '@/tema/tokens';

// Si esta página es la ventana emergente de Google o Facebook, entrega el resultado y se cierra.
maybeCompleteAuthSession();

/**
 * Web: la presentación y el acceso son públicos y van sin marco.
 * El sistema (directorio, citas, avisos, perfil) pide sesión y va dentro del marco.
 */
export default function RaizWeb() {
  const [fuentesListas, errorFuentes] = useFonts({ Urbanist_500Medium, Urbanist_600SemiBold, Urbanist_700Bold });
  if (!fuentesListas && !errorFuentes) return null;

  return (
    <ProveedorSesion>
      <View style={{ flex: 1 }}>
        <Contenido />
        {/* Solo en desarrollo, mientras se elige la paleta definitiva. */}
        {__DEV__ ? <SelectorPaleta /> : null}
      </View>
    </ProveedorSesion>
  );
}

function Contenido() {
  const ruta = usePathname();
  const { cargando, token } = useSesion();

  if (esRutaPublica(ruta)) return <Slot />;

  if (cargando) {
    return (
      <View style={{ flex: 1, backgroundColor: colores.fondo, justifyContent: 'center' }}>
        <Cargando />
      </View>
    );
  }

  if (!token) {
    // Se guarda la ruta completa (con sus filtros) para volver a ella después de entrar.
    const volver = typeof window === 'undefined' ? ruta : `${window.location.pathname}${window.location.search}`;
    return <Redirect href={{ pathname: '/entrar', params: { volver } }} />;
  }

  return (
    <MarcoWeb>
      <Slot />
    </MarcoWeb>
  );
}
