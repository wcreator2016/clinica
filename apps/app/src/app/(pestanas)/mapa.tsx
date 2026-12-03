import { Map as IconoMapa, MapPin, Navigation, WifiOff } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { ErrorApi, type MedicoListado, pedir } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { colores, espacios, radios } from '@/tema/tokens';
import { abrirRuta } from '@/util/ruta';

/**
 * Consultorios y «Cómo llegar». El mapa con MapLibre y las teselas de
 * Venezuela alojadas en el VPS llega con la prueba técnica 2 (docs/proyecto.md, 9.4):
 * necesita una compilación de desarrollo de Expo, no funciona en Expo Go.
 */
export default function Mapa() {
  const [medicos, setMedicos] = useState<MedicoListado[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = async () => {
    setError(null);
    try {
      setMedicos(await pedir<MedicoListado[]>('/medicos'));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar los consultorios.');
    }
  };

  useEffect(() => {
    void cargar();
  }, []);

  const consultorios = useMemo(() => {
    const mapa = new Map<string, { m: MedicoListado; medicos: string[] }>();
    for (const m of medicos ?? []) {
      const actual = mapa.get(m.consultorioId);
      if (actual) actual.medicos.push(m.nombre);
      else mapa.set(m.consultorioId, { m, medicos: [m.nombre] });
    }
    return [...mapa.values()];
  }, [medicos]);

  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        Consultorios
      </Texto>
      <View
        style={{
          borderRadius: radios.lg,
          borderWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: '#C9C8C1',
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
      ) : medicos === null ? (
        <Cargando />
      ) : consultorios.length === 0 ? (
        <Aviso icono={MapPin} titulo="Todavía no hay consultorios" texto="Aparecerán cuando haya médicos disponibles." />
      ) : (
        consultorios.map(({ m, medicos: nombres }) => (
          <Tarjeta key={m.consultorioId} style={{ gap: 6 }}>
            <Texto variante="encabezado">{m.consultorioNombre}</Texto>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <MapPin size={16} color={colores.tenue} strokeWidth={1.9} />
              <Texto variante="cuerpoSm" color={colores.tenue} style={{ flex: 1 }}>
                {m.direccion}
              </Texto>
            </View>
            <Texto variante="cuerpoSm" color={colores.tenue}>
              {nombres.join(' · ')}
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
