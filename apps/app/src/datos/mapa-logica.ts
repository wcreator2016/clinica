import type { Lugar, TipoLugar } from './lugares';

/** Los tipos de lugar tal como se nombran en el mapa de la app. */
export const NOMBRE_TIPO: Record<TipoLugar, string> = {
  consultorio: 'Consultorio',
  clinica: 'Clínica',
  farmacia: 'Farmacia',
  laboratorio: 'Laboratorio',
  imagen: 'Centro de imagen',
};

/** Lugares como puntos GeoJSON (longitud primero). El tipo decide el color. */
export function puntosDe(lugares: Lugar[]) {
  return {
    type: 'FeatureCollection' as const,
    features: lugares.map((l) => ({
      type: 'Feature' as const,
      properties: { clave: l.clave, tipo: l.tipo },
      geometry: { type: 'Point' as const, coordinates: [l.lng, l.lat] },
    })),
  };
}

/** Recuadro que contiene los lugares: [oeste, sur, este, norte]. Con uno solo deja algo de margen alrededor. */
export function recuadroDe(lugares: Pick<Lugar, 'lat' | 'lng'>[]): [number, number, number, number] | null {
  if (lugares.length === 0) return null;
  const lats = lugares.map((l) => l.lat);
  const lngs = lugares.map((l) => l.lng);
  const margen = 0.005;
  return [Math.min(...lngs) - margen, Math.min(...lats) - margen, Math.max(...lngs) + margen, Math.max(...lats) + margen];
}

/** Los lugares del mismo edificio: sus puntos se tapan y en el mapa solo se podría tocar uno. */
export function mismoSitio(lugares: Lugar[], clave: string): Lugar[] {
  const elegido = lugares.find((l) => l.clave === clave);
  if (!elegido) return [];
  const cerca = (l: Lugar) => Math.abs(l.lat - elegido.lat) < 0.00015 && Math.abs(l.lng - elegido.lng) < 0.00015;
  return [elegido, ...lugares.filter((l) => l !== elegido && cerca(l))];
}

/** Círculo de `radioKm` alrededor de un punto, como polígono de 64 lados, para pintar una zona. */
export function circuloDe(centro: { lat: number; lng: number }, radioKm: number) {
  const dLat = radioKm / 110.574;
  const dLng = radioKm / (111.32 * Math.cos((centro.lat * Math.PI) / 180));
  const anillo = Array.from({ length: 65 }, (_, i) => {
    const a = (i / 64) * 2 * Math.PI;
    return [centro.lng + dLng * Math.cos(a), centro.lat + dLat * Math.sin(a)];
  });
  return { type: 'Feature' as const, geometry: { type: 'Polygon' as const, coordinates: [anillo] }, properties: {} };
}

export function nombreLugar(l: Pick<Lugar, 'titulo' | 'sede'>): string {
  return l.sede ? `${l.titulo} · ${l.sede}` : l.titulo;
}

export function direccionLugar(l: Pick<Lugar, 'direccion' | 'ciudad'>): string {
  return l.ciudad && !l.direccion.includes(l.ciudad) ? `${l.direccion}, ${l.ciudad}` : l.direccion;
}
