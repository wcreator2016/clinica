/**
 * Da (o quita) el rol de administrador a una cuenta que ya existe, sin tocar contraseñas:
 * la persona crea su cuenta normal en la web y luego, en el servidor,
 *
 *   npm run db:hacer-admin -w @clinic/api -- persona@correo.com
 *   npm run db:hacer-admin -w @clinic/api -- persona@correo.com --quitar
 *
 * Solo convierte cuentas de paciente (una de profesional tiene su ficha y su agenda). Cierra sus
 * sesiones abiertas para que vuelva a entrar con el rol nuevo.
 */
import { Client } from 'pg';
import { cargarEntorno } from '../config';

async function principal() {
  const correo = process.argv.slice(2).find((a) => !a.startsWith('--'))?.trim().toLowerCase();
  const quitar = process.argv.includes('--quitar');
  if (!correo || !correo.includes('@')) {
    console.error('Uso: hacer-admin <correo> [--quitar]');
    process.exitCode = 1;
    return;
  }
  const c = new Client({ connectionString: cargarEntorno().databaseUrl });
  await c.connect();
  try {
    await c.query('begin');
    const { rows } = await c.query<{ id: string; rol: string }>(`select id, rol from usuario where lower(correo) = $1 for update`, [correo]);
    const u = rows[0];
    if (!u) throw new Error(`No hay ninguna cuenta con el correo ${correo}. Créala primero en la web.`);
    const desde = quitar ? 'admin' : 'paciente';
    if (u.rol !== desde) {
      throw new Error(quitar ? 'Esa cuenta no es de administrador.' : `Esa cuenta es de ${u.rol}: solo se convierten cuentas de paciente.`);
    }
    if (!quitar) await c.query(`insert into paciente (usuario_id) values ($1) on conflict do nothing`, [u.id]);
    await c.query(`update usuario set rol = $2 where id = $1`, [u.id, quitar ? 'paciente' : 'admin']);
    await c.query(`delete from sesion where usuario_id = $1`, [u.id]);
    await c.query('commit');
    console.log(quitar ? `${correo} ya no es administrador.` : `${correo} ya es administrador. Que vuelva a iniciar sesión y entre en /admin.`);
  } catch (error) {
    await c.query('rollback');
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await c.end();
  }
}

void principal();
