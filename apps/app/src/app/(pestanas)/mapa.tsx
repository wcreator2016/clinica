import { MapPin, Navigation, WifiOff } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { CabeceraVolver } from '@/componentes/app';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { lugaresDeMapa, type PuntosMapa } from '@/datos/lugares';
import { useDatos } from '@/datos/usar-datos';
import { colores } from '@/tema/tokens';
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
      <CabeceraVolver titulo="Cómo llegar" siNoHay="/inicio" />
      <Texto variante="cuerpo" color={colores.tenue}>
        Toca un lugar y se abre la ruta en la app de mapas de tu teléfono. Pronto verás aquí el mapa.
      </Texto>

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
        <View>
          {puntos.map((m) => (
            <Pressable
              key={m.clave}
              accessibilityRole="button"
              accessibilityLabel={`Cómo llegar a ${m.nombre}. ${m.direccion}`}
              onPress={() => abrirRuta(m.lat, m.lng)}
              style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 }, pressed && { opacity: 0.6 }]}>
              <View style={{ flex: 1, gap: 1 }}>
                <Texto variante="encabezado">{m.nombre}</Texto>
                <Texto variante="cuerpoSm" color={colores.tenue}>
                  {m.direccion}
                </Texto>
                {m.detalle ? (
                  <Texto variante="cuerpoSm" color={colores.tenue} numberOfLines={1}>
                    {m.detalle}
                  </Texto>
                ) : null}
              </View>
              <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.aguaSuave }}>
                <Navigation size={19} color={colores.aguaTexto} strokeWidth={2.1} />
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </Pantalla>
  );
}
