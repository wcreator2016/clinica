import { Map as IconoMapa, MapPin, Navigation, WifiOff } from 'lucide-react-native';
import { View } from 'react-native';
import type { Establecimiento } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { useDatos } from '@/datos/usar-datos';
import { colores, espacios, radios } from '@/tema/tokens';
import { abrirRuta } from '@/util/ruta';

/**
 * Consultorios y «Cómo llegar». El mapa con MapLibre y las teselas de
 * Venezuela alojadas en el VPS llega con la prueba técnica 2 (docs/proyecto.md, 9.4):
 * necesita una compilación de desarrollo de Expo, no funciona en Expo Go.
 */
interface PuntosMapa {
  consultorios: {
    id: string;
    nombre: string;
    direccion: string;
    ciudad: string | null;
    lat: number;
    lng: number;
    clinicaNombre: string | null;
    medicos: { medicoId: string; nombre: string; profesion: string }[];
  }[];
  establecimientos: Establecimiento[];
}

export default function Mapa() {
  const { datos, error, recargar } = useDatos<PuntosMapa>('/mapa', 'No pudimos cargar los consultorios.');
  const cargar = recargar;
  const puntos = datos
    ? [
        ...datos.consultorios.map((c) => ({
          clave: c.id,
          nombre: c.clinicaNombre ? `${c.nombre} · ${c.clinicaNombre}` : c.nombre,
          direccion: c.direccion,
          detalle: c.medicos.map((m) => m.nombre).join(' · '),
          lat: c.lat,
          lng: c.lng,
        })),
        ...datos.establecimientos.map((e) => ({
          clave: e.slug,
          nombre: e.nombre,
          direccion: e.direccion,
          detalle: e.tipo === 'farmacia' ? 'Farmacia' : 'Laboratorio',
          lat: e.lat,
          lng: e.lng,
        })),
      ]
    : null;

  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        Lugares
      </Texto>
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
          El mapa interactivo llega con la prueba técnica del mapa de Venezuela. Mientras tanto, «Cómo llegar» abre la
          ruta en tu app de mapas.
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
        <Aviso icono={MapPin} titulo="Todavía no hay lugares" texto="Aparecerán cuando haya médicos o establecimientos aprobados." />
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
