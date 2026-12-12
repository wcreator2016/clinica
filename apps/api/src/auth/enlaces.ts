import { randomBytes } from 'node:crypto';
import { hashToken } from './auth.service';

type Consultor = { query: (texto: string, valores: unknown[]) => Promise<unknown> };

export type MotivoEnlace = 'recuperar' | 'invitacion';

/** Horas de validez: recuperar es urgente y sensible; una invitación puede tardar en abrirse. */
export const HORAS_ENLACE: Record<MotivoEnlace, number> = { recuperar: 1, invitacion: 72 };

/** Dirección pública de la web (para los enlaces de los correos). */
export function urlWeb(): string {
  const explicita = process.env.URL_PUBLICA_WEB;
  if (explicita) return explicita.replace(/\/$/, '');
  const api = process.env.URL_PUBLICA_API;
  if (api) return api.replace(/\/api\/?$/, '').replace(/\/$/, '');
  return 'http://localhost:8081';
}

/**
 * Crea un enlace de un solo uso para elegir contraseña. Anula los anteriores sin usar de la misma
 * persona: solo vale el último que pidió.
 */
export async function crearEnlaceClave(c: Consultor, usuarioId: string, motivo: MotivoEnlace): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await c.query(`update enlace_clave set usado_en = now() where usuario_id = $1 and usado_en is null`, [usuarioId]);
  await c.query(
    `insert into enlace_clave (usuario_id, token_hash, motivo, expira_en)
     values ($1, $2, $3, now() + make_interval(hours => $4))`,
    [usuarioId, hashToken(token), motivo, HORAS_ENLACE[motivo]],
  );
  return `${urlWeb()}/clave?t=${token}`;
}
