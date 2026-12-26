/**
 * Avisos por correo: qué avisos crean un envío, cómo los manda la tarea (con idempotencia y
 * reintentos), el recordatorio del día antes y la preferencia de no recibirlos.
 */
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { TareaCorreos } from '../src/citas/tarea-correos';
import { Correo } from '../src/comun/correo';
import { crearMedico as crearMedicoBase, crearPaciente as crearPacienteBase, Entorno, horaCaracas, prepararEntorno, reservar } from './utilidades';

let entorno: Entorno;
let tarea: TareaCorreos;
let proveedor: Server;
/** Lo que recibe el falso proveedor de correo; `respuesta` decide si acepta o rechaza. */
const recibidos: { cuerpo: { to: string[]; subject: string; text: string; html: string }; idempotencia: string | undefined }[] = [];
let respuesta = 200;

const leer = (r: IncomingMessage) =>
  new Promise<string>((ok) => {
    let t = '';
    r.on('data', (d) => (t += d));
    r.on('end', () => ok(t));
  });

beforeAll(async () => {
  entorno = await prepararEntorno();
  tarea = entorno.app.get(TareaCorreos);
  proveedor = createServer(async (req, res) => {
    recibidos.push({ cuerpo: JSON.parse(await leer(req)), idempotencia: req.headers['idempotency-key'] as string | undefined });
    res.writeHead(respuesta, { 'content-type': 'application/json' }).end('{"id":"x"}');
  });
  await new Promise<void>((ok) => proveedor.listen(0, '127.0.0.1', ok));
  process.env.RESEND_API_URL = `http://127.0.0.1:${(proveedor.address() as AddressInfo).port}/emails`;
  process.env.RESEND_API_KEY = 're_prueba';
  process.env.CORREO_REMITENTE = 'Sanu <no-responder@prueba.local>';
});
afterAll(async () => {
  delete process.env.RESEND_API_URL;
  delete process.env.RESEND_API_KEY;
  delete process.env.CORREO_REMITENTE;
  await new Promise((ok) => proveedor?.close(ok));
  await entorno?.cerrar();
});
beforeEach(async () => {
  // Cada prueba ve solo sus envíos.
  await entorno.pool.query(`update envio_aviso set estado = 'descartado' where estado in ('pendiente', 'enviando')`);
  recibidos.length = 0;
  respuesta = 200;
});

/** Las pruebas usan @prueba.local, a la que nunca se envía: aquí cada cuenta tiene una dirección normal. */
const correoDe = (id: string) => `${id}@correo-sanu.com.ve`;
async function crearPaciente(pool: typeof entorno.pool) {
  const p = await crearPacienteBase(pool);
  await pool.query(`update usuario set correo = $2 where id = $1`, [p.id, correoDe(p.id)]);
  return p;
}
async function crearMedico(pool: typeof entorno.pool, nombre?: string) {
  const m = await crearMedicoBase(pool, nombre);
  await pool.query(`update usuario set correo = $2 where id = $1`, [m.id, correoDe(m.id)]);
  return m;
}

const envios = async (usuarioId: string) =>
  (
    await entorno.pool.query<{ clave: string; estado: string; intentos: number; error: string | null }>(
      `select a.clave_evento as clave, e.estado::text as estado, e.intentos, e.error
         from envio_aviso e join aviso a on a.id = e.aviso_id
        where a.usuario_id = $1 and e.canal = 'correo' order by a.creado_en`,
      [usuarioId],
    )
  ).rows;

describe('avisos por correo', () => {
  it('una cita confirmada llega por correo al paciente, con el botón a sus citas', async () => {
    const medico = await crearMedico(entorno.pool, 'Dra. Correo');
    const paciente = await crearPaciente(entorno.pool);
    const r = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(3, '09:00') });
    expect(r.estado).toBe(201);

    expect(await envios(paciente.id)).toEqual([expect.objectContaining({ estado: 'pendiente', intentos: 0 })]);
    expect((await tarea.pasar()).enviados).toBe(1);

    expect(recibidos).toHaveLength(1);
    const [m] = recibidos;
    expect(m.cuerpo.to).toEqual([correoDe(paciente.id)]);
    expect(m.cuerpo.subject).toBe('Tu cita está confirmada');
    expect(m.cuerpo.text).toContain('Dra. Correo');
    expect(m.cuerpo.text).toMatch(/Abrir en Sanu: http\S+\/citas/);
    expect(m.cuerpo.text).toContain('desactívalos en tu perfil');
    expect(m.idempotencia).toMatch(/^aviso-[0-9a-f-]{36}$/);
    expect(await envios(paciente.id)).toEqual([expect.objectContaining({ estado: 'enviado', intentos: 1 })]);

    // Otra pasada no lo reenvía.
    await tarea.pasar();
    expect(recibidos).toHaveLength(1);
  });

  it('una solicitud llega por correo al médico; al paciente solo le queda en la bandeja', async () => {
    const medico = await crearMedico(entorno.pool);
    const paciente = await crearPaciente(entorno.pool);
    process.env.CITAS_FLEXIBLES = 'activas'; // apagadas por defecto en la beta
    const r = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(3, '15:00') }).finally(
      () => delete process.env.CITAS_FLEXIBLES,
    );
    expect(r.estado).toBe(201);
    expect(await envios(medico.id)).toEqual([expect.objectContaining({ clave: expect.stringMatching(/:solicitud$/) })]);
    expect(await envios(paciente.id)).toEqual([]);
    await tarea.pasar();
    expect(recibidos.map((x) => x.cuerpo.subject)).toEqual(['Nueva solicitud de cita']);
    expect(recibidos[0].cuerpo.text).toMatch(/\/agenda/);
  });

  it('si el proveedor falla, reintenta más tarde y al final lo da por fallido', async () => {
    const medico = await crearMedico(entorno.pool);
    const paciente = await crearPaciente(entorno.pool);
    await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(3, '10:00') });
    respuesta = 500;
    await tarea.pasar();
    expect(await envios(paciente.id)).toEqual([expect.objectContaining({ estado: 'pendiente', intentos: 1 })]);
    // Aún no toca reintentar: la espera crece con cada intento.
    await tarea.pasar();
    expect(recibidos).toHaveLength(1);
    for (let i = 0; i < 4; i++) {
      await entorno.pool.query(`update envio_aviso set ultimo_intento_en = now() - interval '1 hour' where estado = 'pendiente'`);
      await tarea.pasar();
    }
    expect(await envios(paciente.id)).toEqual([expect.objectContaining({ estado: 'fallido', intentos: 5 })]);
    // Todos los intentos llevan la misma clave de idempotencia.
    expect(new Set(recibidos.map((x) => x.idempotencia)).size).toBe(1);
  });

  it('quien desactiva los correos en su perfil sigue viendo el aviso en la bandeja, pero no recibe el correo', async () => {
    const medico = await crearMedico(entorno.pool);
    const paciente = await crearPaciente(entorno.pool);
    const cambio = await fetch(`${entorno.url}/perfil`, {
      method: 'PATCH',
      headers: { authorization: `Bearer ${paciente.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ avisosCorreo: false }),
    });
    expect((await cambio.json()).avisosCorreo).toBe(false);
    await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(3, '11:00') });
    await tarea.pasar();
    expect(recibidos).toHaveLength(0);
    expect(await envios(paciente.id)).toEqual([expect.objectContaining({ estado: 'descartado', error: 'desactivado por la persona' })]);
  });

  it('recordatorio el día antes, una sola vez, y se descarta si la cita cambia antes de enviarse', async () => {
    const medico = await crearMedico(entorno.pool, 'Dr. Recuerda');
    const paciente = await crearPaciente(entorno.pool);
    const r = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(3, '08:30') });
    const citaId: string = r.cuerpo.id;
    await tarea.pasar(); // la confirmación
    recibidos.length = 0;

    // Se reservó hace días y es dentro de 20 horas.
    await entorno.pool.query(
      `update cita set inicio = now() + interval '20 hours', fin = now() + interval '20 hours 30 minutes', creada_en = now() - interval '3 days'
        where id = $1`,
      [citaId],
    );
    expect((await tarea.pasar()).recordatorios).toBe(1);
    expect(recibidos.map((x) => x.cuerpo.subject)).toEqual([expect.stringMatching(/^(Mañana|Hoy) tienes cita$/)]);
    expect(recibidos[0].cuerpo.text).toContain('Dr. Recuerda');
    expect(recibidos[0].cuerpo.text).toContain('Consultorio A');
    expect((await tarea.pasar()).recordatorios).toBe(0);

    // Una cita reprogramada (versión nueva) tiene su propio recordatorio; el de la versión vieja, si
    // aún no salió, se descarta.
    await entorno.pool.query(`update envio_aviso set estado = 'pendiente', ultimo_intento_en = null where estado = 'enviado'
                               and aviso_id in (select id from aviso where clave_evento like $1)`, [`cita:${citaId}:v1:recordatorio%`]);
    await entorno.pool.query(`update cita set version = 2 where id = $1`, [citaId]);
    recibidos.length = 0;
    await tarea.crearRecordatorios();
    await tarea.enviarPendientes();
    const estados = await envios(paciente.id);
    expect(estados.find((e) => e.clave.endsWith(':v1:recordatorio:24h'))).toMatchObject({ estado: 'descartado', error: 'la cita cambió' });
    expect(estados.find((e) => e.clave.endsWith(':v2:recordatorio:24h'))).toMatchObject({ estado: 'enviado' });
    expect(recibidos).toHaveLength(1);
  });

  it('al final del día recuerda al médico, una sola vez y sin correo, las citas de hoy sin cerrar', async () => {
    const medico = await crearMedico(entorno.pool);
    const reciente = await crearMedico(entorno.pool);
    const avisos = async (id: string) =>
      (await entorno.pool.query(`select titulo from aviso where usuario_id = $1 and clave_evento like 'cierre:%'`, [id])).rows;
    // Dos citas de hoy ya terminadas (medianoche de Caracas) y, para el otro médico, una de ayer.
    const inicioHoy = `((now() at time zone 'America/Caracas')::date::timestamp at time zone 'America/Caracas')`;
    for (const [m, hora, cuando] of [
      [medico, '08:00', `${inicioHoy}`],
      [medico, '09:00', `${inicioHoy} + interval '1 second'`],
      [reciente, '08:00', `${inicioHoy} - interval '1 day'`],
    ] as const) {
      const p = await crearPaciente(entorno.pool);
      const r = await reservar(entorno.url, p, { medicoConsultorioId: m.consultorioA, inicio: horaCaracas(3, hora) });
      expect(r.estado).toBe(201);
      await entorno.pool.query(`update cita set inicio = ${cuando}, fin = ${cuando} + interval '1 second' where id = $1`, [r.cuerpo.id]);
    }
    await tarea.crearCierres(24); // todavía no es la hora
    expect(await avisos(medico.id)).toEqual([]);
    await tarea.crearCierres(0);
    await tarea.crearCierres(0);
    expect(await avisos(medico.id)).toEqual([{ titulo: 'Tienes 2 citas de hoy sin cerrar' }]);
    expect(await avisos(reciente.id)).toEqual([]);
    expect(await envios(medico.id)).toEqual([]);
  });

  it('no hay recordatorio para una cita reservada con menos de un día de antelación', async () => {
    const medico = await crearMedico(entorno.pool);
    const paciente = await crearPaciente(entorno.pool);
    const r = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(3, '09:30') });
    await entorno.pool.query(
      `update cita set inicio = now() + interval '20 hours', fin = now() + interval '20 hours 30 minutes', creada_en = now() - interval '1 hour'
        where id = $1`,
      [r.cuerpo.id],
    );
    expect((await tarea.pasar()).recordatorios).toBe(0);
  });

  it('nunca envía a las cuentas de demostración ni a dominios de prueba', async () => {
    const medico = await crearMedico(entorno.pool);
    const paciente = await crearPaciente(entorno.pool);
    await entorno.pool.query(`update usuario set correo = $2 where id = $1`, [paciente.id, `paciente.demo${paciente.id.slice(0, 6)}@demo.clinic`]);
    await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(3, '11:30') });
    await tarea.pasar();
    expect(recibidos).toHaveLength(0);
    expect(await envios(paciente.id)).toEqual([expect.objectContaining({ estado: 'descartado', error: 'dirección de demostración' })]);
    // Y el envío directo (por ejemplo, recuperar la contraseña) tampoco sale.
    expect(await entorno.app.get(Correo).enviar({ para: 'alguien@ejemplo.clinic', asunto: 'x', parrafos: ['x'] })).toBe(false);
    expect(await entorno.app.get(Correo).enviar({ para: 'alguien@pruebas.test', asunto: 'x', parrafos: ['x'] })).toBe(false);
    expect(recibidos).toHaveLength(0);
  });

  it('sin proveedor configurado, fuera de producción el correo queda en el registro local y no se reintenta', async () => {
    const correo = entorno.app.get(Correo);
    const clave = process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_KEY;
    try {
      const medico = await crearMedico(entorno.pool);
      const paciente = await crearPaciente(entorno.pool);
      await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(3, '10:30') });
      await tarea.pasar();
      expect(correo.pendientes.at(-1)).toMatchObject({ asunto: 'Tu cita está confirmada', para: correoDe(paciente.id) });
      expect(await envios(paciente.id)).toEqual([expect.objectContaining({ estado: 'descartado', error: 'correo sin configurar' })]);
    } finally {
      process.env.RESEND_API_KEY = clave;
    }
  });
});
