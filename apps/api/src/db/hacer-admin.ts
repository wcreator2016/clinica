/**
 * Da (o quita) el rol de administrador, sin que nadie más conozca la contraseña:
 *
 *   npm run db:hacer-admin -w @clinic/api -- persona@correo.com --nombre "Nombre Apellido"
 *   npm run db:hacer-admin -w @clinic/api -- persona@correo.com --quitar
 *
 * - Si la cuenta no existe, la crea como administrador y sin contraseña, e imprime un enlace de un
 *   solo uso (válido 72 horas) para que esa persona elija la suya. Hace falta `--nombre`.
 * - Si existe y es de paciente, la convierte. Una de profesional no se toca (tiene ficha y agenda).
 * - Si ya es administrador, imprime un enlace nuevo (sirve si perdió el anterior).
 *
 * Cierra las sesiones abiertas de la cuenta para que vuelva a entrar con el rol nuevo.
 */
import { Client } from 'pg';
import { crearEnlaceClave } from '../auth/enlaces';
import { cargarEntorno } from '../config';

function valorDe(opcion: string): string | undefined {
  const i = process.argv.indexOf(opcion);
  return i === -1 ? undefined : process.argv[i + 1]?.trim();
}

async function principal() {
  const args = process.argv.slice(2);
  const nombre = valorDe('--nombre');
  const correo = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--nombre')?.trim().toLowerCase();
  const quitar = args.includes('--quitar');
  if (!correo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    console.error('Uso: hacer-admin <correo> [--nombre "Nombre Apellido"] [--quitar]');
    process.exitCode = 1;
    return;
  }
  const c = new Client({ connectionString: cargarEntorno().databaseUrl });
  await c.connect();
  try {
    await c.query('begin');
    const { rows } = await c.query<{ id: string; rol: string; con_clave: boolean }>(
      `select id, rol, clave_hash is not null as con_clave from usuario where lower(correo) = $1 for update`,
      [correo],
    );
    let u = rows[0];
    let enlace: string | null = null;

    if (quitar) {
      if (!u || u.rol !== 'admin') throw new Error('Esa cuenta no es de administrador.');
      await c.query(`update usuario set rol = 'paciente' where id = $1`, [u.id]);
    } else if (!u) {
      if (!nombre || nombre.length < 2) throw new Error('No hay ninguna cuenta con ese correo. Para crearla, añade --nombre "Nombre Apellido".');
      const creado = await c.query<{ id: string }>(
        `insert into usuario (rol, nombre, correo, clave_hash) values ('admin', $1, $2, null) returning id`,
        [nombre, correo],
      );
      u = { id: creado.rows[0].id, rol: 'admin', con_clave: false };
      await c.query(`insert into paciente (usuario_id) values ($1) on conflict do nothing`, [u.id]);
      enlace = await crearEnlaceClave(c, u.id, 'invitacion');
    } else if (u.rol === 'medico') {
      throw new Error('Esa cuenta es de un profesional: no se convierte. Usa otro correo para administrar.');
    } else {
      if (u.rol === 'paciente') {
        await c.query(`insert into paciente (usuario_id) values ($1) on conflict do nothing`, [u.id]);
        await c.query(`update usuario set rol = 'admin' where id = $1`, [u.id]);
      }
      // Ya administrador (o sin contraseña): un enlace nuevo para elegirla.
      if (u.rol === 'admin' || !u.con_clave) enlace = await crearEnlaceClave(c, u.id, 'invitacion');
    }

    await c.query(`update sesion set revocada_en = now() where usuario_id = $1 and revocada_en is null`, [u.id]);
    await c.query('commit');
    if (quitar) {
      console.log(`${correo} ya no es administrador.`);
    } else {
      console.log(`${correo} es administrador.`);
      console.log(
        enlace
          ? `Enlace para elegir la contraseña (un solo uso, vence en 72 horas). Ábrelo solo esa persona:\n${enlace}`
          : 'Que vuelva a iniciar sesión con su contraseña y entre en /admin.',
      );
    }
  } catch (error) {
    await c.query('rollback');
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await c.end();
  }
}

void principal();
