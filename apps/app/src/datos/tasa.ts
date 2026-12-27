import type { TasaBcv } from '@/api/cliente';
import { useDatos } from './usar-datos';

/** La tasa BCV del día, o null si no hay ninguna reciente. */
export function useTasa(): TasaBcv | null {
  return useDatos<TasaBcv | null>('/tasa-bcv').datos ?? null;
}

const EN_BOLIVARES = / y (?:en )?(?:bolívares|Bs) a la tasa del BCV/g;

/**
 * Para los textos que cuentan que los precios salen «en dólares y en bolívares a la tasa del BCV»: si hoy
 * no hay tasa, quita la segunda parte, para no prometer lo que las fichas no enseñan. Mientras carga, y en
 * el HTML generado, el texto va completo.
 */
export function useTextoPrecios(): (texto: string) => string {
  const { datos, cargando, error } = useDatos<TasaBcv | null>('/tasa-bcv');
  const sinTasa = !cargando && !error && datos === null;
  return (texto) => (sinTasa ? texto.replace(EN_BOLIVARES, '') : texto);
}
