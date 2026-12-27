import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Client, Pool } from 'pg';
import { crearApp } from '../src/app';
import { cargarEntorno } from '../src/config';
import { aplicarMigraciones } from '../src/db/migraciones';

/** Base de datos de pruebas: PostgreSQL real (docker-compose), nunca una simulada. */
export function urlPruebas(): string {
  cargarEntorno();
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error('Falta DATABASE_URL_TEST en apps/api/.env');
  return url;
}

async function crearBaseSiFalta(url: string): Promise<void> {
  const destino = new URL(url);
  const nombre = destino.pathname.slice(1);
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const cliente = new Client({ connectionString: admin.toString() });
  await cliente.connect();
  try {
    const { rowCount } = await cliente.query('select 1 from pg_database where datname = $1', [nombre]);
    if (!rowCount) await cliente.query(`create database "${nombre.replace(/"/g, '')}"`);
  } finally {
    await cliente.end();
  }
}

export interface Entorno {
  app: NestFastifyApplication;
  url: string;
  pool: Pool;
  cerrar: () => Promise<void>;
}

/** Base limpia con las migraciones aplicadas y la API escuchando en un puerto libre. */
export async function prepararEntorno(): Promise<Entorno> {
  const urlBase = urlPruebas();
  await crearBaseSiFalta(urlBase);
  await aplicarMigraciones(urlBase);
  const pool = new Pool({ connectionString: urlBase, max: 5 });
  await pool.query(`
    truncate usuario, especialidad, consultorio, idempotencia, aviso, envio_aviso, dispositivo,
             pago, cita, ocupacion_agenda, cambio_cita, bloqueo, horario, medico_consultorio,
             medico_especialidad, medico, paciente, sesion, familiar, clinica, establecimiento, ajuste, identidad_externa, mensaje_contacto restart identity cascade`);
  const app = await crearApp(urlBase);
  await app.listen(0, '127.0.0.1');
  const direccion = app.getHttpServer().address();
  const puerto = typeof direccion === 'object' && direccion ? direccion.port : 0;
  return {
    app,
    url: `http://127.0.0.1:${puerto}`,
    pool,
    cerrar: async () => {
      await app.close();
      await pool.end();
    },
  };
}

/** Fecha local de Caracas (AAAA-MM-DD) dentro de `dias` días. */
export function fechaCaracas(dias: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas' }).format(
    new Date(Date.now() + dias * 24 * 60 * 60 * 1000),
  );
}

/** Instante ISO de una hora local de Caracas (UTC−4, sin horario de verano). */
export function horaCaracas(dias: number, hora: string): string {
  return new Date(`${fechaCaracas(dias)}T${hora}:00-04:00`).toISOString();
}

export interface Medico {
  id: string;
  consultorioA: string;
  consultorioB: string;
}

/**
 * Médico aprobado, con suscripción vigente y dos consultorios:
 * - A: todos los días, 08:00–12:00 automáticas de 30 min y 14:00–18:00 flexibles de 30 min.
 * - B: todos los días, 08:00–12:00 automáticas de 45 min (para probar solapes entre consultorios).
 */
export async function crearMedico(pool: Pool, nombre = 'Médico de prueba'): Promise<Medico> {
  const id = randomUUID();
  await pool.query(
    `insert into usuario (id, rol, nombre, correo, clave_hash) values ($1, 'medico', $2, $3, 'sin-clave')`,
    [id, nombre, `medico-${id}@prueba.local`],
  );
  await pool.query(`insert into medico (usuario_id, estado) values ($1, 'aprobado')`, [id]);
  await pool.query(
    `insert into pago (medico_id, concepto, monto, moneda, metodo, fecha_pago, periodo_desde, periodo_hasta)
     values ($1, 'suscripcion', 10, 'USD', 'zelle', current_date, current_date - 1, current_date + 60)`,
    [id],
  );
  const consultorios: string[] = [];
  for (const nombreConsultorio of ['Consultorio A', 'Consultorio B']) {
    const { rows } = await pool.query<{ id: string }>(
      `insert into consultorio (nombre, direccion, ubicacion)
       values ($1, 'Dirección de prueba', st_makepoint(-66.9036, 10.4806)::geography) returning id`,
      [nombreConsultorio],
    );
    const mc = await pool.query<{ id: string }>(
      `insert into medico_consultorio (medico_id, consultorio_id) values ($1, $2) returning id`,
      [id, rows[0].id],
    );
    consultorios.push(mc.rows[0].id);
  }
  const [a, b] = consultorios;
  for (let dia = 0; dia < 7; dia++) {
    await pool.query(
      `insert into horario (medico_consultorio_id, dia_semana, inicio, fin, duracion_minutos, tipo) values
         ($1, $3, '08:00', '12:00', 30, 'automatica'),
         ($1, $3, '14:00', '18:00', 30, 'flexible'),
         ($2, $3, '08:00', '12:00', 45, 'automatica')`,
      [a, b, dia],
    );
  }
  return { id, consultorioA: a, consultorioB: b };
}

export interface Paciente {
  id: string;
  token: string;
}

/** Paciente con sesión iniciada (se crea directamente para no pagar 50 hashes argon2). */
export async function crearPaciente(pool: Pool): Promise<Paciente> {
  const id = randomUUID();
  const token = randomBytes(32).toString('base64url');
  await pool.query(
    `insert into usuario (id, rol, nombre, correo, clave_hash) values ($1, 'paciente', 'Paciente de prueba', $2, 'sin-clave')`,
    [id, `paciente-${id}@prueba.local`],
  );
  await pool.query(`insert into paciente (usuario_id) values ($1)`, [id]);
  await pool.query(
    `insert into sesion (usuario_id, token_hash, expira_en) values ($1, $2, now() + interval '1 day')`,
    [id, createHash('sha256').update(token).digest('hex')],
  );
  return { id, token };
}

export interface Respuesta {
  estado: number;
  cuerpo: any;
  repetida: boolean;
}

export async function reservar(
  url: string,
  paciente: Paciente,
  datos: { medicoConsultorioId: string; inicio: string; motivoConsulta?: string; reemplaza?: string },
  clave: string = randomUUID(),
): Promise<Respuesta> {
  const r = await fetch(`${url}/citas`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${paciente.token}`,
      'idempotency-key': clave,
    },
    body: JSON.stringify(datos),
  });
  return { estado: r.status, cuerpo: await r.json(), repetida: r.headers.get('idempotent-replayed') === 'true' };
}
