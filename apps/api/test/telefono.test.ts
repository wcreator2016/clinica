/**
 * Notificaciones en el teléfono: a qué teléfonos van, qué se lee en la pantalla bloqueada, qué se descarta y
 * qué pasa si FCM falla o si el teléfono cambia de dueño. FCM y Google son un servidor local de mentira.
 */
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { TareaTelefono } from '../src/citas/tarea-telefono';
import { crearMedico, crearPaciente, Entorno, horaCaracas, type Paciente, prepararEntorno, reservar } from './utilidades';

let entorno: Entorno;
let tarea: TareaTelefono;
let google: Server;
let carpeta: string;
interface Mensaje {
  token: string;
  notification: { title: string; body: string };
  data: Record<string, string>;
  android: { notification: { channel_id: string; tag: string } };
}
const recibidos: Mensaje[] = [];
let accesos = 0;
let respuesta: { estado: number; cuerpo: unknown } = { estado: 200, cuerpo: {} };

const leer = (r: IncomingMessage) =>
  new Promise<string>((ok) => {
    let t = '';
    r.on('data', (d) => (t += d));
    r.on('end', () => ok(t));
  });

beforeAll(async () => {
  entorno = await prepararEntorno();
  tarea = entorno.app.get(TareaTelefono);
  google = createServer(async (req, res) => {
    const cuerpo = await leer(req);
    if (req.url === '/token') {
      accesos++;
      const valido = new URLSearchParams(cuerpo).get('assertion')?.split('.').length === 3;
      res.writeHead(valido ? 200 : 400).end(JSON.stringify({ access_token: 'acceso', expires_in: 3600 }));
      return;
    }
    expect(req.url).toBe('/v1/projects/sanu-prueba/messages:send');
    expect(req.headers.authorization).toBe('Bearer acceso');
    recibidos.push(JSON.parse(cuerpo).message);
    res.writeHead(respuesta.estado, { 'content-type': 'application/json' }).end(JSON.stringify(respuesta.cuerpo));
  });
  await new Promise<void>((ok) => google.listen(0, '127.0.0.1', ok));
  const url = `http://127.0.0.1:${(google.address() as AddressInfo).port}`;
  carpeta = mkdtempSync(join(tmpdir(), 'sanu-fcm-'));
  const ruta = join(carpeta, 'cuenta.json');
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  writeFileSync(
    ruta,
    JSON.stringify({
      project_id: 'sanu-prueba',
      client_email: 'x@prueba.local',
      private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
      token_uri: `${url}/token`,
    }),
  );
  process.env.FCM_CUENTA_SERVICIO = ruta;
  process.env.FCM_API_URL = url;
});
afterAll(async () => {
  delete process.env.FCM_CUENTA_SERVICIO;
  delete process.env.FCM_API_URL;
  rmSync(carpeta, { recursive: true, force: true });
  await new Promise((ok) => google?.close(ok));
  await entorno?.cerrar();
});
beforeEach(async () => {
  await entorno.pool.query(`delete from dispositivo`);
  recibidos.length = 0;
  respuesta = { estado: 200, cuerpo: {} };
});

const llamar = (p: { token: string }, metodo: string, ruta: string, cuerpo?: unknown) =>
  fetch(`${entorno.url}${ruta}`, {
    method: metodo,
    headers: { authorization: `Bearer ${p.token}`, ...(cuerpo ? { 'content-type': 'application/json' } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
const nuevoToken = () => `token-fcm-${randomUUID()}`;
async function conTelefono(p: { token: string }, token = nuevoToken()) {
  expect((await llamar(p, 'PUT', '/auth/telefono', { plataforma: 'android', token })).status).toBe(204);
  return token;
}
const envios = async (tabla: 'envio_aviso' | 'envio_mensaje') =>
  (await entorno.pool.query(`select estado::text as estado, intentos, error from ${tabla} where dispositivo_id is not null`)).rows;

/** Médico con sesión y paciente con una cita confirmada entre ambos. */
async function pareja(hora: string, antes?: (p: Paciente) => Promise<unknown>) {
  const medico = await crearMedico(entorno.pool, 'Dra. Reservada');
  const paciente = await crearPaciente(entorno.pool);
  await antes?.(paciente);
  const r = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(3, hora) });
  expect(r.estado).toBe(201);
  const tokenMedico = randomUUID();
  await entorno.pool.query(
    `insert into sesion (usuario_id, token_hash, expira_en) values ($1, encode(sha256($2::bytea), 'hex'), now() + interval '1 day')`,
    [medico.id, tokenMedico],
  );
  return { medico: { id: medico.id, token: tokenMedico }, paciente, citaId: r.cuerpo.id as string };
}
const escribir = (de: { token: string }, a: string) =>
  llamar(de, 'POST', `/conversaciones/${a}/mensajes`, { id: randomUUID(), texto: 'Resultados de la biopsia' });

describe('notificaciones en el teléfono', () => {
  it('la cita confirmada llega a cada teléfono con la sesión abierta, sin datos de la cita', async () => {
    const tokens: string[] = [];
    await pareja('08:00', async (p) => {
      tokens.push(await conTelefono(p));
      const otra = randomUUID();
      await entorno.pool.query(
        `insert into sesion (usuario_id, token_hash, expira_en) values ($1, encode(sha256($2::bytea), 'hex'), now() + interval '1 day')`,
        [p.id, otra],
      );
      tokens.push(await conTelefono({ token: otra }));
    });
    expect(await tarea.pasar()).toBe(2);
    expect(recibidos.map((m) => m.token).sort()).toEqual(tokens.sort());
    expect(recibidos[0].notification).toEqual({ title: 'Tu cita está confirmada', body: 'Toca para verlo en Sanu.' });
    expect(recibidos[0].data).toEqual({ aviso: expect.any(String), destino: 'cita' });
    expect(recibidos[0].android.notification).toEqual({ channel_id: 'avisos', tag: `aviso-${recibidos[0].data.aviso}` });
    expect(JSON.stringify(recibidos)).not.toContain('Reservada');
    // No se repite, y el acceso de Google se reutiliza.
    expect(await tarea.pasar()).toBe(0);
    expect(accesos).toBe(1);
  });

  it('un mensaje nuevo avisa sin decir de quién ni qué dice; varios seguidos avisan una vez', async () => {
    const { medico, paciente } = await pareja('08:30');
    await conTelefono(paciente);
    expect((await escribir(medico, paciente.id)).status).toBe(201);
    expect((await escribir(medico, paciente.id)).status).toBe(201);
    expect(await tarea.pasar()).toBe(1);
    expect(recibidos[0].notification.title).toBe('Tienes un mensaje nuevo');
    expect(recibidos[0].data).toEqual({ conversacion: medico.id });
    expect(JSON.stringify(recibidos)).not.toMatch(/biopsia|Reservada/);
  });

  it('no suena si ya lo leyó en la app', async () => {
    const { medico, paciente } = await pareja('09:00', conTelefono);
    await entorno.pool.query(`update aviso set leido_en = now() where usuario_id = $1`, [paciente.id]);
    await escribir(medico, paciente.id);
    await llamar(paciente, 'GET', `/conversaciones/${medico.id}`);
    expect(await tarea.pasar()).toBe(0);
    expect(await envios('envio_aviso')).toEqual([expect.objectContaining({ estado: 'descartado', error: 'ya leído' })]);
    expect(await envios('envio_mensaje')).toEqual([expect.objectContaining({ estado: 'descartado', error: 'ya leído' })]);
  });

  it('al cerrar la sesión el teléfono deja de recibir', async () => {
    const { medico, paciente } = await pareja('09:30', conTelefono);
    expect((await llamar(paciente, 'DELETE', '/auth/sesion')).status).toBe(204);
    await escribir(medico, paciente.id);
    expect(await tarea.pasar()).toBe(0);
    expect(recibidos).toHaveLength(0);
  });

  it('una sesión revocada por otra vía (cambio de contraseña) tampoco recibe', async () => {
    const { paciente } = await pareja('10:00', conTelefono);
    await entorno.pool.query(`update sesion set revocada_en = now() where usuario_id = $1`, [paciente.id]);
    expect(await tarea.pasar()).toBe(0);
    expect(await envios('envio_aviso')).toEqual([expect.objectContaining({ error: 'sesión cerrada' })]);
  });

  it('si otra persona entra en el mismo teléfono, no le llega lo pendiente de la anterior', async () => {
    let token = '';
    await pareja('10:30', async (p) => (token = await conTelefono(p)));
    const otra = await crearPaciente(entorno.pool);
    await conTelefono(otra, token);
    expect(await tarea.pasar()).toBe(0);
    const { rows } = await entorno.pool.query(`select usuario_id from dispositivo where token_push = $1`, [token]);
    expect(rows).toEqual([{ usuario_id: otra.id }]);
  });

  it('un token renovado sustituye al anterior de la misma sesión', async () => {
    const p = await crearPaciente(entorno.pool);
    await conTelefono(p);
    const nuevo = await conTelefono(p);
    await conTelefono(p, nuevo);
    const { rows } = await entorno.pool.query(`select token_push from dispositivo where usuario_id = $1`, [p.id]);
    expect(rows).toEqual([{ token_push: nuevo }]);
  });

  it('olvida el teléfono si la app se desinstaló', async () => {
    const { paciente } = await pareja('11:00', conTelefono);
    respuesta = { estado: 404, cuerpo: { error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } } };
    expect(await tarea.pasar()).toBe(0);
    expect((await entorno.pool.query(`select 1 from dispositivo where usuario_id = $1`, [paciente.id])).rowCount).toBe(0);
  });

  it('si FCM falla reintenta más tarde y al final lo deja', async () => {
    const { medico, paciente } = await pareja('11:30', conTelefono);
    await escribir(medico, paciente.id);
    respuesta = { estado: 503, cuerpo: { error: { status: 'UNAVAILABLE' } } };
    await tarea.pasar();
    await tarea.pasar(); // aún no toca
    expect(recibidos).toHaveLength(2);
    for (let i = 0; i < 4; i++) {
      for (const t of ['envio_aviso', 'envio_mensaje']) {
        await entorno.pool.query(`update ${t} set ultimo_intento_en = now() - interval '1 hour' where estado = 'pendiente'`);
      }
      await tarea.pasar();
    }
    for (const t of ['envio_aviso', 'envio_mensaje'] as const) {
      expect(await envios(t)).toEqual([expect.objectContaining({ estado: 'fallido', intentos: 5 })]);
    }
  });

  it('un reintento de mensaje no choca con otro pendiente de la misma conversación', async () => {
    const { medico, paciente } = await pareja('08:00');
    await conTelefono(paciente);
    await escribir(medico, paciente.id);
    // Se quedó a mitad hace rato y después llegó otro mensaje.
    await entorno.pool.query(`update envio_mensaje set estado = 'enviando', ultimo_intento_en = now() - interval '1 hour'`);
    await escribir(medico, paciente.id);
    expect(await tarea.pasar()).toBe(1);
  });

  it('el recordatorio de una cita que cambió se descarta', async () => {
    const { paciente, citaId } = await pareja('09:00');
    await conTelefono(paciente);
    await entorno.pool.query(
      `with a as (insert into aviso (usuario_id, clave_evento, tipo, destino, cita_id, version_cita, titulo, cuerpo)
         values ($1, 'cita:' || $2::text || ':v1:recordatorio:24h', 'cita', 'cita', $2::uuid, 1, 'x', 'x') returning id)
       insert into envio_aviso (aviso_id, canal, dispositivo_id) select a.id, 'app', d.id from a, dispositivo d`,
      [paciente.id, citaId],
    );
    await entorno.pool.query(`update cita set version = 2 where id = $1`, [citaId]);
    expect(await tarea.pasar()).toBe(0);
    expect(await envios('envio_aviso')).toEqual([expect.objectContaining({ error: 'la cita cambió' })]);
  });

  it('un aviso general del equipo llega a los teléfonos, y su respuesta de soporte también', async () => {
    const p = await crearPaciente(entorno.pool);
    await conTelefono(p);
    const admin = await crearPaciente(entorno.pool);
    await entorno.pool.query(`update usuario set rol = 'admin' where id = $1`, [admin.id]);
    const { rows } = await entorno.pool.query(`select count(*)::int as n from usuario where rol = 'paciente'`);
    const r = await llamar(admin, 'POST', '/admin/comunicados', {
      destino: 'pacientes', titulo: 'Mantenimiento', cuerpo: 'Esta noche.', esperados: rows[0].n,
    });
    expect(r.status, await r.clone().text()).toBe(201);
    expect((await llamar(admin, 'POST', `/conversaciones/${p.id}/mensajes`, { id: randomUUID(), texto: 'Hola' })).status).toBe(201);
    expect(await tarea.pasar()).toBe(2);
    expect(recibidos.map((m) => m.notification.title).sort()).toEqual(['Aviso del equipo de Sanu', 'Tienes un mensaje nuevo']);
  });

  it('solo se registra con sesión y con un token de Android', async () => {
    const p = await crearPaciente(entorno.pool);
    expect((await llamar({ token: 'nada' }, 'PUT', '/auth/telefono', { plataforma: 'android', token: nuevoToken() })).status).toBe(401);
    expect((await llamar(p, 'PUT', '/auth/telefono', { plataforma: 'web', token: nuevoToken() })).status).toBe(400);
  });
});
