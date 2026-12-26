import type { MiCita } from '@/api/cliente';

/** Estados de una cita que todavía cuenta para el cupo y se puede tocar. */
export const ESTADOS_ACTIVOS = ['pendiente', 'confirmada', 'cambio_propuesto'];

/**
 * Si la cita cuenta como próxima, igual que en el cupo del servidor: en un estado activo y sin haber
 * terminado. Una cita pasada sigue «confirmada» hasta que el profesional la cierra, pero ya no ocupa cupo.
 */
export function citaVigente(c: Pick<MiCita, 'estado' | 'inicio' | 'fin' | 'inicioPropuesto' | 'conservaHora'>, ahora: number): boolean {
  if (!ESTADOS_ACTIVOS.includes(c.estado)) return false;
  const inicio = new Date(c.inicio).getTime();
  const fin = new Date(c.fin).getTime();
  // Si la propuesta reemplaza la hora, la cita ocupa la hora propuesta.
  const movida = c.estado === 'cambio_propuesto' && c.inicioPropuesto && !c.conservaHora;
  return (movida ? new Date(c.inicioPropuesto as string).getTime() + (fin - inicio) : fin) > ahora;
}
