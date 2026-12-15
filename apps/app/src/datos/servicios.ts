import type { LineaServicio } from '@/api/cliente';

/** Lo que se puede pedir en cada línea (la API valida los mismos valores). */
export const CATEGORIAS: Record<LineaServicio, Record<string, string>> = {
  traslados: {
    ambulancia_basica: 'Ambulancia básica',
    ambulancia_avanzada: 'Ambulancia con soporte avanzado',
    silla_ruedas: 'Unidad para silla de ruedas',
    acompanado: 'Traslado con acompañante',
  },
  tecnica: {
    imagen: 'Equipos de imagen',
    monitoreo: 'Monitores y equipos de cuidados',
    esterilizacion: 'Esterilización y autoclaves',
    laboratorio: 'Equipos de laboratorio',
    odontologia: 'Equipos de odontología',
    rehabilitacion: 'Equipos de rehabilitación',
    otro: 'Otro equipo',
  },
};

export const MARCA_LINEA: Record<LineaServicio, string> = { traslados: 'Sanu Traslados', tecnica: 'Sanu Técnica' };

export const categoria = (linea: LineaServicio, clave: string) => CATEGORIAS[linea][clave] ?? clave;

const formatoFecha = new Intl.DateTimeFormat('es-VE', {
  timeZone: 'America/Caracas',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});
/** «mié, 16 dic, 9:30 a. m.». */
export const fechaServicio = (iso: string) => formatoFecha.format(new Date(iso));

/** «$ 45» o «Bs. 1.250,50», como en el panel de pagos. */
export const montoServicio = (monto: number, moneda: 'USD' | 'VES') =>
  `${moneda === 'USD' ? '$' : 'Bs.'} ${monto.toLocaleString('es-VE', { minimumFractionDigits: Number.isInteger(monto) ? 0 : 2, maximumFractionDigits: 2 })}`;

/** Enlace a la ruta en la app de mapas del teléfono (Google Maps abre en cualquier sistema). */
export const enlaceMapa = (lat: number, lng: number) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

/** «0414 123 45 67» → enlace de WhatsApp con el código de Venezuela. */
export function enlaceWhatsapp(telefono: string): string {
  const digitos = telefono.replace(/\D/g, '');
  const internacional = digitos.startsWith('58') ? digitos : `58${digitos.replace(/^0/, '')}`;
  return `https://wa.me/${internacional}`;
}

export const ESTADO_SOLICITUD = {
  abierta: 'Recibiendo presupuestos',
  asignada: 'Proveedor elegido',
  cumplida: 'Cumplida',
  cancelada: 'Cancelada',
  vencida: 'Vencida',
} as const;
