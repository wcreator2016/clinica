import * as Location from 'expo-location';
import { useCallback, useState, useSyncExternalStore } from 'react';

export interface Punto {
  lat: number;
  lng: number;
}

/** Dónde está la persona, mientras la app siga abierta. Solo vive en el teléfono: no se guarda ni se envía. */
let actual: Punto | null = null;
const oyentes = new Set<() => void>();
const leer = () => actual;
const escuchar = (f: () => void) => {
  oyentes.add(f);
  return () => {
    oyentes.delete(f);
  };
};

const conLimite = <T>(promesa: Promise<T>, ms: number) =>
  Promise.race([promesa, new Promise<never>((_, no) => setTimeout(() => no(new Error('sin señal')), ms))]);

/** `ubicar` pide permiso solo cuando la persona toca el botón. */
export function useUbicacion() {
  const yo = useSyncExternalStore(escuchar, leer);
  const [ubicando, setUbicando] = useState(false);
  const ubicar = useCallback(async (): Promise<{ punto: Punto } | { error: string }> => {
    setUbicando(true);
    try {
      const permiso = await Location.requestForegroundPermissionsAsync();
      if (permiso.status !== 'granted') return { error: 'Activa la ubicación en los ajustes del teléfono.' };
      // Una de hace poco sirve y llega al instante; bajo techo, la nueva puede no llegar nunca.
      const reciente = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 });
      const p = reciente ?? (await conLimite(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 12_000));
      actual = { lat: p.coords.latitude, lng: p.coords.longitude };
      oyentes.forEach((f) => f());
      return { punto: actual };
    } catch {
      return { error: 'No encontramos tu ubicación. Activa el GPS.' };
    } finally {
      setUbicando(false);
    }
  }, []);
  return { yo, ubicando, ubicar };
}
