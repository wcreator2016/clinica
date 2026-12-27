import { Redirect, Slot, usePathname } from 'expo-router';
import { maybeCompleteAuthSession } from 'expo-web-browser';
import { View } from 'react-native';
import { Cargando } from '@/componentes/base';
import { Asistente } from '@/componentes/web/asistente/asistente';
import { MarcoWeb } from '@/componentes/web/marco';
import { MetaRuta, tieneMetaPropia, useTituloUnico } from '@/componentes/web/metadatos';
import { SelectorPaleta } from '@/componentes/web/selector-paleta';
import { esRutaSinMarco, requiereSesion, rutaActual } from '@/sesion/rutas';
import { ProveedorSesion, useSesion } from '@/sesion/sesion';
import { colores } from '@/tema/tokens';

// Si esta página es la ventana emergente de Google o Facebook, entrega el resultado y se cierra.
maybeCompleteAuthSession();

/**
 * Web: la presentación y el acceso van sin marco. El directorio, el mapa y las fichas se ven sin cuenta,
 * dentro del marco; lo personal (citas, avisos, perfil) pide sesión.
 */
export default function RaizWeb() {
  // Urbanist se declara en app/+html.tsx: las páginas se generan como HTML al construir, con el texto ya
  // escrito para buscadores y vistas previas, y no se espera a las fuentes para dibujarlas.

  return (
    <ProveedorSesion>
      <View style={{ flex: 1 }}>
        <Contenido />
        <Asistente />
        {/* Solo en desarrollo, mientras se elige la paleta definitiva. */}
        {__DEV__ ? <SelectorPaleta /> : null}
      </View>
    </ProveedorSesion>
  );
}

function Contenido() {
  const ruta = usePathname();
  useTituloUnico();
  return (
    <>
      {/* Un solo <title> por página: las que dependen de sus datos ponen el suyo con MetaPagina. */}
      {tieneMetaPropia(ruta) ? null : <MetaRuta ruta={ruta} />}
      <ContenidoRuta ruta={ruta} />
    </>
  );
}

function ContenidoRuta({ ruta }: { ruta: string }) {
  const { cargando, token } = useSesion();

  if (esRutaSinMarco(ruta)) return <Slot />;

  if (!requiereSesion(ruta)) {
    return (
      <MarcoWeb>
        <Slot />
      </MarcoWeb>
    );
  }

  if (cargando) {
    return (
      <View style={{ flex: 1, backgroundColor: colores.fondo, justifyContent: 'center' }}>
        <Cargando />
      </View>
    );
  }

  if (!token) {
    // Se guarda la ruta completa (con sus filtros) para volver a ella después de entrar.
    return <Redirect href={{ pathname: '/entrar', params: { volver: rutaActual(ruta) } }} />;
  }

  return (
    <MarcoWeb>
      <Slot />
    </MarcoWeb>
  );
}
