import type { TasaBcv } from '@/api/cliente';

const usd = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const bs = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Precio de la consulta: «USD 30» y, si el administrador publicó la tasa BCV,
 * su equivalente «Bs. 3.015,00». Sin precio: null (la tarjeta dice «Consultar precio»).
 */
export function formatoPrecio(precioUsd: number | null, tasa: TasaBcv | null) {
  if (precioUsd === null) return null;
  return {
    usd: `USD ${usd.format(precioUsd)}`,
    bs: tasa ? `Bs. ${bs.format(precioUsd * tasa.valor)}` : null,
  };
}
