import { router } from 'expo-router';
import { ArrowLeft, Map as IconoMapa, MapPin, Navigation, WifiOff } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { Aviso, Boton, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { lugaresDeMapa, type PuntosMapa } from '@/datos/lugares';
import { useDatos } from '@/datos/usar-datos';
import { colores, espacios, radios } from '@/tema/tokens';
import { abrirRuta } from '@/util/ruta';

/**
 * Consultorios y «Cómo llegar». El mapa con MapLibre y las teselas de
 * Venezuela alojadas en el VPS llega con la prueba técnica 2 (docs/proyecto.md, 9.4):
 * necesita una compilación de desarrollo de Expo, no funciona en Expo Go.
 */
export default function Mapa() {
  const { datos, error, recargar } = useDatos<PuntosMapa>('/mapa', 'No pudimos cargar los consultorios.');
  const cargar = recargar;
  const puntos = datos
    ? lugaresDeMapa(datos).map((l) => ({
        clave: l.clave,
        nombre: l.sede ? `${l.titulo} · ${l.sede}` : l.titulo,
        direccion: l.ciudad && !l.direccion.includes(l.ciudad) ? `${l.direccion}, ${l.ciudad}` : l.direccion,
        detalle:
          l.tipo === 'farmacia'
            ? 'Farmacia'
            : l.tipo === 'laboratorio'
              ? 'Laboratorio'
              : l.tipo === 'imagen'
                ? 'Centro de imagen'
              : l.medicos.map((m) => m.nombre).join(' · '),
        lat: l.lat,
        lng: l.lng,
      }))
    : null;

  return (
    <Pantalla>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: espacios.sm }}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/inicio'))}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          hitSlop={6}
          style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.superficie2 }}>
          <ArrowLeft size={20} color={colores.tinta} strokeWidth={2.2} />
        </Pressable>
        <Texto variante="titulo" accessibilityRole="header">
          Cómo llegar
        </Texto>
      </View>
      <View
        style={{
          borderRadius: radios.lg,
          borderWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: colores.lineaFuerte,
          padding: espacios.md,
          flexDirection: 'row',
          gap: 12,
          alignItems: 'center',
        }}>
        <IconoMapa size={22} color={colores.tinta2} strokeWidth={1.9} />
        <Texto variante="cuerpoSm" color={colores.tinta2} style={{ flex: 1 }}>
          El mapa interactivo llega con la prueba técnica del mapa de Venezuela. Mientras tanto, «Cómo llegar» abre la ruta en tu
          app de mapas.
        </Texto>
      </View>

      {error ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar los consultorios"
          texto={error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar()} />}
        />
      ) : puntos === null ? (
        <Cargando />
      ) : puntos.length === 0 ? (
        <Aviso
          icono={MapPin}
          titulo="Todavía no hay lugares"
          texto="Aparecerán cuando haya médicos o establecimientos aprobados."
        />
      ) : (
        puntos.map((m) => (
          <Tarjeta key={m.clave} style={{ gap: 6 }}>
            <Texto variante="encabezado">{m.nombre}</Texto>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <MapPin size={16} color={colores.tenue} strokeWidth={1.9} />
              <Texto variante="cuerpoSm" color={colores.tenue} style={{ flex: 1 }}>
                {m.direccion}
              </Texto>
            </View>
            <Texto variante="cuerpoSm" color={colores.tenue}>
              {m.detalle}
            </Texto>
            <Boton
              titulo="Cómo llegar"
              icono={Navigation}
              onPress={() => abrirRuta(m.lat, m.lng)}
              compacto
              style={{ marginTop: 6 }}
            />
          </Tarjeta>
        ))
      )}
      <Texto variante="cuerpoSm" color={colores.tenue} style={{ textAlign: 'center' }}>
        Las rutas se abren en Google Maps o en la app de mapas del teléfono.
      </Texto>
    </Pantalla>
  );
}
