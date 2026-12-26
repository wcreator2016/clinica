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

/** El precio como se dice: «30 dólares (Bs. 3.015,00)». Para la app. */
export function precioHablado(precioUsd: number | null, tasa: TasaBcv | null): string {
  const p = formatoPrecio(precioUsd, tasa);
  if (!p || precioUsd === null) return 'Pregunta el precio';
  const dolares = precioUsd === 0 ? 'Gratis' : `${usd.format(precioUsd)} ${precioUsd === 1 ? 'dólar' : 'dólares'}`;
  return p.bs && precioUsd > 0 ? `${dolares} (${p.bs})` : dolares;
}
