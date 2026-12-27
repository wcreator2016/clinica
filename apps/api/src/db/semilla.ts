/**
 * Datos de EJEMPLO para desarrollo: `npm run db:semilla -w @clinic/api`.
 * Cuentas de ejemplo (contraseña de todas: ejemplo-1234):
 *   - paciente@ejemplo.clinic (paciente)
 *   - medico1@ejemplo.clinic, medico2@ejemplo.clinic, medico3@ejemplo.clinic (médicos)
 * Todos los nombres van marcados como «Ejemplo»: no son médicos ni consultorios
 * reales y nunca deben llegar a producción.
 */
import argon2 from 'argon2';
import { Client } from 'pg';
import { cargarEntorno } from '../config';

const { databaseUrl } = cargarEntorno();

async function sembrar() {
  if (process.env.NODE_ENV === 'production') throw new Error('La semilla de ejemplo no se usa en producción.');
  const c = new Client({ connectionString: databaseUrl });
  await c.connect();
  try {
    await c.query('begin');
    const clave = await argon2.hash('ejemplo-1234', { type: argon2.argon2id });
    const paciente = await c.query<{ id: string }>(
      `insert into usuario (rol, nombre, correo, clave_hash) values ('paciente', 'Paciente de ejemplo', 'paciente@ejemplo.clinic', $1)
       on conflict do nothing returning id`,
      [clave],
    );
    if (paciente.rows[0]) {
      await c.query(`insert into paciente (usuario_id) values ($1)`, [paciente.rows[0].id]);
    }

    const ya = await c.query(`select 1 from usuario where correo like 'medico%@ejemplo.clinic'`);
    if (ya.rowCount) {
      await sembrarFase1(c);
      await c.query('commit');
      console.log('La semilla de ejemplo ya estaba cargada; datos de la fase 1 comprobados.');
      return;
    }

    const especialidades: Record<string, string> = {};
    for (const nombre of ['Medicina general', 'Pediatría', 'Cardiología']) {
      const { rows } = await c.query<{ id: string }>(
        `insert into especialidad (nombre) values ($1) on conflict (nombre) do update set nombre = excluded.nombre returning id`,
        [nombre],
      );
      especialidades[nombre] = rows[0].id;
    }

    // Coordenadas de referencia en Caracas, solo para ver el mapa y las rutas.
    const consultorios = [
      { nombre: 'Consultorio de ejemplo A', direccion: 'Dirección de ejemplo A, Caracas', lng: -66.8535, lat: 10.4961 },
      { nombre: 'Consultorio de ejemplo B', direccion: 'Dirección de ejemplo B, Caracas', lng: -66.8792, lat: 10.4880 },
    ];
    const idsConsultorio: string[] = [];
    for (const co of consultorios) {
      const { rows } = await c.query<{ id: string }>(
        `insert into consultorio (nombre, direccion, ubicacion) values ($1, $2, st_makepoint($3, $4)::geography) returning id`,
        [co.nombre, co.direccion, co.lng, co.lat],
      );
      idsConsultorio.push(rows[0].id);
    }

    const medicos = [
      { nombre: 'Médico de ejemplo 1', especialidad: 'Medicina general', consultorios: [0, 1] },
      { nombre: 'Médica de ejemplo 2', especialidad: 'Pediatría', consultorios: [0] },
      { nombre: 'Médico de ejemplo 3', especialidad: 'Cardiología', consultorios: [1] },
    ];
    for (const [i, m] of medicos.entries()) {
      const { rows } = await c.query<{ id: string }>(
        `insert into usuario (rol, nombre, correo, clave_hash) values ('medico', $1, $2, $3) returning id`,
        [m.nombre, `medico${i + 1}@ejemplo.clinic`, clave],
      );
      const id = rows[0].id;
      await c.query(`insert into medico (usuario_id, estado) values ($1, 'aprobado')`, [id]);
      await c.query(`insert into medico_especialidad (medico_id, especialidad_id) values ($1, $2)`, [
        id,
        especialidades[m.especialidad],
      ]);
      await c.query(
        `insert into pago (medico_id, concepto, monto, moneda, metodo, referencia, fecha_pago, periodo_desde, periodo_hasta)
         values ($1, 'suscripcion', 1, 'USD', 'otro', 'EJEMPLO', current_date, current_date, current_date + 90)`,
        [id],
      );
      for (const [j, indice] of m.consultorios.entries()) {
        const mc = await c.query<{ id: string }>(
          `insert into medico_consultorio (medico_id, consultorio_id) values ($1, $2) returning id`,
          [id, idsConsultorio[indice]],
        );
        // Lunes a sábado. En el primer consultorio, mañanas y tardes;
        // en el segundo, solo tardes para no solapar al mismo médico.
        for (let dia = 1; dia <= 6; dia++) {
          if (j === 0) {
            await c.query(
              `insert into horario (medico_consultorio_id, dia_semana, inicio, fin, duracion_minutos, tipo) values
                 ($1, $2, '08:00', '12:00', 30, 'automatica'),
                 ($1, $2, '14:00', '16:00', 30, 'automatica')`,
              [mc.rows[0].id, dia],
            );
          } else {
            await c.query(
              `insert into horario (medico_consultorio_id, dia_semana, inicio, fin, duracion_minutos, tipo) values
                 ($1, $2, '16:00', '18:00', 30, 'automatica')`,
              [mc.rows[0].id, dia],
            );
          }
        }
      }
    }
    await sembrarFase1(c);
    await c.query('commit');
    console.log('Semilla de ejemplo cargada: 3 médicos, 2 consultorios, 3 especialidades, 1 clínica, 1 farmacia y 1 laboratorio.');
  } catch (error) {
    await c.query('rollback');
    throw error;
  } finally {
    await c.end();
  }
}

/**
 * Datos de ejemplo de la fase 1 (clínica, farmacia, laboratorio, precios, ciudad).
 * Idempotente: se puede ejecutar sobre una base que ya tenga la semilla anterior.
 * No fija la tasa BCV: ese dato real lo introduce el administrador.
 */
async function sembrarFase1(c: Client) {
  await c.query(
    `update consultorio set estado_region = 'Distrito Capital', ciudad = 'Caracas'
      where nombre like 'Consultorio de ejemplo%' and ciudad is null`,
  );
  const clinica = await c.query<{ id: string }>(
    `insert into clinica (slug, nombre, descripcion, estado, es_prueba)
     values ('clinica-de-ejemplo', 'Clínica de ejemplo', 'Clínica de ejemplo para desarrollo. No es un centro real.', 'aprobado', true)
     on conflict (slug) do update set nombre = excluded.nombre returning id`,
  );
  await c.query(`update consultorio set clinica_id = $1 where nombre = 'Consultorio de ejemplo A'`, [clinica.rows[0].id]);
  // Precios de ejemplo: uno de los consultorios queda sin precio («Consultar precio»).
  await c.query(
    `update medico_consultorio mc set precio_consulta_usd = p.precio
       from (values ('medico1@ejemplo.clinic', 'Consultorio de ejemplo A', 30.00),
                    ('medico2@ejemplo.clinic', 'Consultorio de ejemplo A', 25.00)) as p(correo, consultorio, precio)
       join usuario u on u.correo = p.correo
       join consultorio co on co.nombre = p.consultorio
      where mc.medico_id = u.id and mc.consultorio_id = co.id and mc.precio_consulta_usd is null`,
  );
  await c.query(
    `insert into establecimiento (tipo, slug, nombre, descripcion, horario, direccion, estado_region, ciudad, ubicacion, estado, es_prueba)
     values ('farmacia', 'farmacia-de-ejemplo', 'Farmacia de ejemplo', 'Farmacia de ejemplo para desarrollo. No es real.',
             'Lunes a sábado, 8:00 a. m. a 8:00 p. m. (ejemplo)', 'Dirección de ejemplo C, Caracas', 'Distrito Capital', 'Caracas',
             st_makepoint(-66.8650, 10.4920)::geography, 'aprobado', true),
            ('laboratorio', 'laboratorio-de-ejemplo', 'Laboratorio de ejemplo', 'Laboratorio de ejemplo para desarrollo. No es real.',
             'Lunes a viernes, 7:00 a. m. a 4:00 p. m. (ejemplo)', 'Dirección de ejemplo D, Caracas', 'Distrito Capital', 'Caracas',
             st_makepoint(-66.8710, 10.5005)::geography, 'aprobado', true)
     on conflict (slug) do nothing`,
  );
}

sembrar().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
