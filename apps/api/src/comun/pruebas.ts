import type { FastifyRequest } from 'fastify';
import type { Pool } from 'pg';
import { hashToken } from '../auth/auth.service';
import { tokenDe } from '../auth/auth.guard';

/**
 * Datos de prueba (`es_prueba`): las cuentas @demo.clinic y @ejemplo.clinic y las fichas que cargan
 * `db/demo.ts` y `db/semilla.ts`. No se borran, pero el directorio público no los enseña. Los ven:
 * - todo el mundo, solo donde `MOSTRAR_DATOS_PRUEBA=1` (desarrollo y pruebas automáticas);
 * - quien entra con una cuenta de prueba, para poder probar el sistema completo donde sea.
 */
export const pruebasVisibles = () => process.env.MOSTRAR_DATOS_PRUEBA === '1';

/** Si esta petición puede ver los datos de prueba. Las rutas públicas no comprueban la sesión: aquí sí. */
export async function verPruebas(pool: Pool, peticion: FastifyRequest): Promise<boolean> {
  if (pruebasVisibles()) return true;
  const token = tokenDe(peticion);
  if (!token) return false;
  const { rowCount } = await pool.query(
    `select 1 from sesion s join usuario u on u.id = s.usuario_id
      where s.token_hash = $1 and s.revocada_en is null and s.expira_en > now() and u.es_prueba`,
    [hashToken(token)],
  );
  return Boolean(rowCount);
}

/** Condición SQL: la cuenta `usuarioId` se puede enseñar (es real, o quien mira ve las de prueba). */
export const sqlCuentaVisible = (usuarioId: string, conPruebas: boolean) =>
  conPruebas ? 'true' : `not exists (select 1 from usuario uq where uq.id = ${usuarioId} and uq.es_prueba)`;

/** Lo mismo para la ficha de una clínica o un establecimiento: ni ella ni su dueño son de prueba. */
export const sqlFichaVisible = (tabla: 'clinica' | 'establecimiento', alias: string, conPruebas: boolean) =>
  conPruebas
    ? 'true'
    : `(not ${alias}.es_prueba
        and not exists (select 1 from negocio nq join usuario uq on uq.id = nq.usuario_id
                         where nq.${tabla}_id = ${alias}.id and uq.es_prueba))`;
