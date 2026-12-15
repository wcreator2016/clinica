/**
 * Mensajes entre paciente y médico: quién puede escribir, cierre por el médico, no leídos,
 * reenvíos sin duplicar y cifrado en la base de datos. Contra PostgreSQL real, a través de la API.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearMedico, crearPaciente, Entorno, horaCaracas, Medico, Paciente, prepararEntorno, reservar } from './utilidades';

let entorno: Entorno;
let medico: Medico;
let tokenMedico: string;
let paciente: Paciente;
let otroPaciente: Paciente;

async function sesionPara(usuarioId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await entorno.pool.query(
    `insert into sesion (usuario_id, token_hash, expira_en) values ($1, $2, now() + interval '1 day')`,
    [usuarioId, createHash('sha256').update(token).digest('hex')],
  );
  return token;
}

async function llamar(metodo: 'GET' | 'POST', ruta: string, token: string, cuerpo?: unknown) {
  const r = await fetch(`${entorno.url}${ruta}`, {
    method: metodo,
    headers: {
      authorization: `Bearer ${token}`,
      ...(cuerpo === undefined ? {} : { 'content-type': 'application/json' }),
    },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  return { estado: r.status, cuerpo: texto ? JSON.parse(texto) : null };
}

/** Las conversaciones con médicos o pacientes (la del equipo de Sanu se prueba en soporte.test.ts). */
const deCitas = (lista: { tipo: string }[]) => lista.filter((c) => c.tipo === 'cita');

const enviar = (token: string, a: string, texto: string, id: string = randomUUID()) =>
  llamar('POST', `/conversaciones/${a}/mensajes`, token, { id, texto });

beforeAll(async () => {
  entorno = await prepararEntorno();
  medico = await crearMedico(entorno.pool, 'Dra. Mensajes');
  tokenMedico = await sesionPara(medico.id);
  paciente = await crearPaciente(entorno.pool);
  otroPaciente = await crearPaciente(entorno.pool);
});

afterAll(async () => {
  await entorno?.cerrar();
});

describe('mensajes', () => {
  it('sin una cita confirmada no hay conversación', async () => {
    expect(deCitas((await llamar('GET', '/conversaciones', paciente.token)).cuerpo)).toEqual([]);
    const r = await enviar(paciente.token, medico.id, 'Hola');
    expect(r.estado).toBe(404);
    expect(r.cuerpo.error).toBe('conversacion_no_disponible');
  });

  it('con la cita confirmada, el paciente escribe y el médico lo ve como no leído', async () => {
    const cita = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(2, '08:00') });
    expect(cita.estado).toBe(201);

    const [antes] = deCitas((await llamar('GET', '/conversaciones', paciente.token)).cuerpo);
    expect(antes).toMatchObject({ contraparteId: medico.id, nombre: 'Dra. Mensajes', puedeEscribir: true, ultimoMensaje: null });
    expect(antes.proximaCita).toBeTruthy();

    const id = randomUUID();
    const r = await enviar(paciente.token, medico.id, '  ¿Debo ir en ayunas?  ', id);
    expect(r.estado).toBe(201);
    expect(r.cuerpo).toMatchObject({ id, texto: '¿Debo ir en ayunas?', deMi: true });

    // Reenviar el mismo mensaje no lo duplica.
    const otraVez = await enviar(paciente.token, medico.id, '¿Debo ir en ayunas?', id);
    expect(otraVez.estado).toBe(201);
    const { rows } = await entorno.pool.query<{ n: number }>(`select count(*)::int as n from mensaje`);
    expect(rows[0].n).toBe(1);

    const [delMedico] = deCitas((await llamar('GET', '/conversaciones', tokenMedico)).cuerpo);
    expect(delMedico).toMatchObject({ contraparteId: paciente.id, detalle: 'Paciente', noLeidos: 1 });
    expect(delMedico.ultimoMensaje).toMatchObject({ texto: '¿Debo ir en ayunas?', deMi: false });
    expect((await llamar('GET', '/bandeja/no-leidos', tokenMedico)).cuerpo).toMatchObject({ mensajes: 1 });

    // Abrir la conversación la marca como leída.
    const abierta = await llamar('GET', `/conversaciones/${paciente.id}`, tokenMedico);
    expect(abierta.cuerpo.mensajes).toHaveLength(1);
    expect(abierta.cuerpo.mensajes[0]).toMatchObject({ texto: '¿Debo ir en ayunas?', deMi: false });
    expect((await llamar('GET', '/bandeja/no-leidos', tokenMedico)).cuerpo.mensajes).toBe(0);

    const respuesta = await enviar(tokenMedico, paciente.id, 'Sí, 8 horas sin comer.');
    expect(respuesta.estado).toBe(201);
    const conversacion = await llamar('GET', `/conversaciones/${medico.id}`, paciente.token);
    expect(conversacion.cuerpo.mensajes.map((m: { deMi: boolean }) => m.deMi)).toEqual([true, false]);
  });

  it('guarda el texto cifrado', async () => {
    const { rows } = await entorno.pool.query<{ contenido_cifrado: string }>(`select contenido_cifrado from mensaje`);
    for (const m of rows) {
      expect(m.contenido_cifrado.startsWith('v1.')).toBe(true);
      expect(m.contenido_cifrado).not.toContain('ayunas');
      expect(m.contenido_cifrado).not.toContain('comer');
    }
  });

  it('otro paciente no puede leer ni escribir en esa conversación', async () => {
    expect((await llamar('GET', `/conversaciones/${medico.id}`, otroPaciente.token)).estado).toBe(404);
    expect((await enviar(otroPaciente.token, medico.id, 'Hola')).estado).toBe(404);
    // Ni usar el id de un mensaje ajeno.
    const { rows } = await entorno.pool.query<{ id: string }>(`select id from mensaje limit 1`);
    const r = await enviar(tokenMedico, paciente.id, 'otro', rows[0].id);
    expect(r.estado).toBe(409);
  });

  it('el médico cierra la conversación y la reabre al escribir', async () => {
    expect((await llamar('POST', `/conversaciones/${paciente.id}/cerrar`, tokenMedico)).estado).toBe(204);
    // Solo el médico puede cerrarla.
    expect((await llamar('POST', `/conversaciones/${medico.id}/cerrar`, paciente.token)).estado).toBe(403);

    const [vista] = deCitas((await llamar('GET', '/conversaciones', paciente.token)).cuerpo);
    expect(vista).toMatchObject({ cerrada: true, puedeEscribir: false });
    const bloqueado = await enviar(paciente.token, medico.id, '¿Sigue ahí?');
    expect(bloqueado.estado).toBe(409);
    expect(bloqueado.cuerpo.error).toBe('conversacion_cerrada');

    expect((await enviar(tokenMedico, paciente.id, 'Le escribo para recordarle la cita.')).estado).toBe(201);
    expect((await enviar(paciente.token, medico.id, 'Gracias, ahí estaré.')).estado).toBe(201);
  });

  it('una cita nueva vuelve a abrir una conversación cerrada', async () => {
    await llamar('POST', `/conversaciones/${paciente.id}/cerrar`, tokenMedico);
    expect((await enviar(paciente.token, medico.id, 'Hola')).estado).toBe(409);

    const cita = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(3, '09:00') });
    expect(cita.estado).toBe(201);
    const [vista] = deCitas((await llamar('GET', '/conversaciones', paciente.token)).cuerpo);
    expect(vista).toMatchObject({ cerrada: false, puedeEscribir: true });
    expect((await enviar(paciente.token, medico.id, 'Reservé otra cita.')).estado).toBe(201);
  });

  it('rechaza mensajes vacíos o demasiado largos', async () => {
    expect((await enviar(paciente.token, medico.id, '   ')).estado).toBe(400);
    expect((await enviar(paciente.token, medico.id, 'a'.repeat(2001))).estado).toBe(400);
  });
});
