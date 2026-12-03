import type { PoolClient } from 'pg';
import { ZONA_HORARIA } from '../config';

export interface NuevoAviso {
  usuarioId: string;
  claveEvento: string;
  tipo: 'cita' | 'cuenta_medico' | 'suscripcion';
  destino: 'cita' | 'perfil' | 'suscripcion';
  citaId?: string;
  versionCita?: number;
  titulo: string;
  cuerpo: string;
}

/**
 * Crea un aviso en la bandeja (fuente de verdad, 4.4) dentro de la transacción
 * que lo origina. La clave de evento es única por destinatario: si el mismo
 * hecho se procesa dos veces, no se duplica.
 */
export async function crearAviso(c: PoolClient, a: NuevoAviso): Promise<void> {
  await c.query(
    `insert into aviso (usuario_id, clave_evento, tipo, destino, cita_id, version_cita, titulo, cuerpo)
     values ($1, $2, $3, $4, $5, $6, $7, $8)
     on conflict (usuario_id, clave_evento) do nothing`,
    [a.usuarioId, a.claveEvento, a.tipo, a.destino, a.citaId ?? null, a.versionCita ?? null, a.titulo, a.cuerpo],
  );
}

const formato = new Intl.DateTimeFormat('es-VE', {
  timeZone: ZONA_HORARIA,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

/** «mar, 24 nov, 10:30 a. m.» en hora de Caracas. */
export function fechaHora(fecha: Date): string {
  return formato.format(fecha);
}
