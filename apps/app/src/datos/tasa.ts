import type { TasaBcv } from '@/api/cliente';
import { useDatos } from './usar-datos';

/** La tasa BCV del día, o null si el administrador aún no la ha publicado. */
export function useTasa(): TasaBcv | null {
  return useDatos<TasaBcv | null>('/tasa-bcv').datos ?? null;
}
