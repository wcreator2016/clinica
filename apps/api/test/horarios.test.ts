/**
 * Horarios del médico: bloques semanales sin cruces entre consultorios, y bloqueos que quitan horas
 * libres pero no se aceptan si hay citas en el tramo. Contra PostgreSQL real, a través de la API.
 */
import { createHash, randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  crearMedico,
  crearPaciente,
  Entorno,
  fechaCaracas,
  horaCaracas,
  Medico,
  Paciente,
  prepararEntorno,
  reservar,
} from './utilidades';

let entorno: Entorno;
let medico: Medico;
let tokenMedico: string;
let otroMedico: Medico;
let tokenOtro: string;
let paciente: Paciente;

async function sesionPara(usuarioId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await entorno.pool.query(
    `insert into sesion (usuario_id, token_hash, expira_en) values ($1, $2, now() + interval '1 day')`,
    [usuarioId, createHash('sha256').update(token).digest('hex')],
  );
  return token;
}

async function llamar(metodo: string, ruta: string, token: string, cuerpo?: unknown) {
  const r = await fetch(`${entorno.url}${ruta}`, {
    method: metodo,
    headers: { authorization: `Bearer ${token}`, ...(cuerpo === undefined ? {} : { 'content-type': 'application/json' }) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  return { estado: r.status, cuerpo: texto ? JSON.parse(texto) : null };
}

/** Día de la semana (0 = domingo) de una fecha de Caracas dentro de `dias` días. */
const diaSemana = (dias: number) => new Date(`${fechaCaracas(dias)}T12:00:00-04:00`).getUTCDay();

async function libres(mcId: string, dias: number): Promise<{ inicio: string }[]> {
  const r = await fetch(`${entorno.url}/consultorios-medico/${mcId}/disponibilidad?desde=${fechaCaracas(dias)}&dias=1`);
  return r.json();
}

beforeAll(async () => {
  entorno = await prepararEntorno();
  medico = await crearMedico(entorno.pool, 'Dr. Horarios');
  tokenMedico = await sesionPara(medico.id);
  otroMedico = await crearMedico(entorno.pool, 'Dra. Ajena');
  tokenOtro = await sesionPara(otroMedico.id);
  paciente = await crearPaciente(entorno.pool);
});

afterAll(async () => {
  await entorno?.cerrar();
});

describe('horarios semanales', () => {
  it('lista los consultorios del médico con sus bloques', async () => {
    const r = await llamar('GET', '/medico/horarios', tokenMedico);
    expect(r.estado).toBe(200);
    expect(r.cuerpo).toHaveLength(2);
    const a = r.cuerpo.find((c: { medicoConsultorioId: string }) => c.medicoConsultorioId === medico.consultorioA);
    expect(a.bloques).toHaveLength(14);
    expect(a.bloques[0]).toMatchObject({ diaSemana: 0, inicio: '08:00', fin: '12:00', duracionMinutos: 30, tipo: 'automatica' });
  });

  it('no deja cruzar bloques del mismo día, aunque sean de otro consultorio', async () => {
    const r = await llamar('POST', '/medico/horarios', tokenMedico, {
      medicoConsultorioId: medico.consultorioB,
      diaSemana: 1,
      inicio: '11:00',
      fin: '13:00',
      duracionMinutos: 30,
      tipo: 'automatica',
    });
    expect(r.estado).toBe(409);
    expect(r.cuerpo.error).toBe('horario_solapado');
    expect(r.cuerpo.mensaje).toContain('lunes');
  });

  it('valida las horas y la duración', async () => {
    const base = { medicoConsultorioId: medico.consultorioA, diaSemana: 1, tipo: 'automatica' };
    expect((await llamar('POST', '/medico/horarios', tokenMedico, { ...base, inicio: '19:00', fin: '18:00', duracionMinutos: 30 })).estado).toBe(400);
    expect((await llamar('POST', '/medico/horarios', tokenMedico, { ...base, inicio: '18:00', fin: '18:20', duracionMinutos: 30 })).estado).toBe(400);
    expect((await llamar('POST', '/medico/horarios', tokenMedico, { ...base, inicio: '25:00', fin: '26:00', duracionMinutos: 30 })).estado).toBe(400);
  });

  it('un bloque nuevo ofrece horas; al cambiarlo y quitarlo, deja de ofrecerlas', async () => {
    const dia = diaSemana(2);
    const creado = await llamar('POST', '/medico/horarios', tokenMedico, {
      medicoConsultorioId: medico.consultorioA,
      diaSemana: dia,
      inicio: '18:00',
      fin: '19:00',
      duracionMinutos: 20,
      tipo: 'automatica',
    });
    expect(creado.estado).toBe(201);
    const horasDe = async () => (await libres(medico.consultorioA, 2)).map((h) => h.inicio);
    expect(await horasDe()).toContain(horaCaracas(2, '18:40'));

    const cambiado = await llamar('PUT', `/medico/horarios/${creado.cuerpo.id}`, tokenMedico, {
      medicoConsultorioId: medico.consultorioA,
      diaSemana: dia,
      inicio: '18:00',
      fin: '19:00',
      duracionMinutos: 60,
      tipo: 'automatica',
    });
    expect(cambiado.estado).toBe(200);
    expect(await horasDe()).toContain(horaCaracas(2, '18:00'));
    expect(await horasDe()).not.toContain(horaCaracas(2, '18:40'));

    // Otro médico no puede tocarlo.
    expect((await llamar('DELETE', `/medico/horarios/${creado.cuerpo.id}`, tokenOtro)).estado).toBe(404);
    expect((await llamar('DELETE', `/medico/horarios/${creado.cuerpo.id}`, tokenMedico)).estado).toBe(204);
    expect(await horasDe()).not.toContain(horaCaracas(2, '18:00'));
  });

  it('un paciente no puede usarlo', async () => {
    expect((await llamar('GET', '/medico/horarios', paciente.token)).estado).toBe(403);
  });
});

describe('calendario', () => {
  const tramo = (inicio: string, fin: string, mc = medico.consultorioA) => ({
    medicoConsultorioId: mc,
    inicio,
    fin,
    duracionMinutos: 30,
    tipo: 'automatica',
  });

  it('un día ajustado usa sus propias horas; al restaurarlo vuelve a la plantilla', async () => {
    const dia = fechaCaracas(6);
    const antes = (await libres(medico.consultorioA, 6)).map((h) => h.inicio);
    expect(antes).toContain(horaCaracas(6, '08:00'));

    const r = await llamar('PUT', `/medico/calendario/${dia}`, tokenMedico, { bloques: [tramo('19:00', '20:00')] });
    expect(r.estado).toBe(204);
    expect((await libres(medico.consultorioA, 6)).map((h) => h.inicio)).toEqual([horaCaracas(6, '19:00'), horaCaracas(6, '19:30')]);
    // El ajuste es del médico entero: el otro consultorio ese día tampoco abre.
    expect(await libres(medico.consultorioB, 6)).toEqual([]);

    // Se puede reservar en la hora del ajuste, y no en la de la plantilla.
    expect((await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(6, '08:00') })).estado).toBe(422);
    const cita = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(6, '19:00') });
    expect(cita.estado).toBe(201);

    const cal = await llamar('GET', `/medico/calendario?desde=${dia}&hasta=${dia}`, tokenMedico);
    expect(cal.cuerpo.ajustes).toEqual([{ fecha: dia, bloques: [expect.objectContaining({ inicio: '19:00', fin: '20:00' })] }]);
    expect(cal.cuerpo.citas).toHaveLength(1);
    expect(cal.cuerpo.citas[0]).toMatchObject({ id: cita.cuerpo.id, pacienteNombre: 'Paciente de prueba' });

    expect((await llamar('DELETE', `/medico/calendario/${dia}`, tokenMedico)).estado).toBe(204);
    expect((await libres(medico.consultorioA, 6)).map((h) => h.inicio)).toContain(horaCaracas(6, '08:00'));
  });

  it('cerrar un día deja sin horas libres', async () => {
    const dia = fechaCaracas(7);
    expect((await llamar('PUT', `/medico/calendario/${dia}`, tokenMedico, { bloques: [] })).estado).toBe(204);
    expect(await libres(medico.consultorioA, 7)).toEqual([]);
    const cal = await llamar('GET', `/medico/calendario?desde=${dia}&hasta=${dia}`, tokenMedico);
    expect(cal.cuerpo.ajustes).toEqual([{ fecha: dia, bloques: [] }]);
    await llamar('DELETE', `/medico/calendario/${dia}`, tokenMedico);
  });

  it('rechaza días pasados, bloques cruzados y consultorios ajenos', async () => {
    expect((await llamar('PUT', `/medico/calendario/${fechaCaracas(-1)}`, tokenMedico, { bloques: [] })).estado).toBe(400);
    const cruce = await llamar('PUT', `/medico/calendario/${fechaCaracas(8)}`, tokenMedico, {
      bloques: [tramo('08:00', '10:00'), tramo('09:00', '11:00', medico.consultorioB)],
    });
    expect(cruce.estado).toBe(409);
    expect(cruce.cuerpo.error).toBe('horario_solapado');
    const ajeno = await llamar('PUT', `/medico/calendario/${fechaCaracas(8)}`, tokenMedico, { bloques: [tramo('08:00', '10:00', otroMedico.consultorioA)] });
    expect(ajeno.estado).toBe(404);
    expect((await llamar('GET', `/medico/calendario?desde=${fechaCaracas(0)}&hasta=${fechaCaracas(90)}`, tokenMedico)).estado).toBe(400);
  });

  it('cambia la plantilla de todos los días de una semana', async () => {
    const dow = diaSemana(9);
    const r = await llamar('PUT', `/medico/plantilla/${dow}`, tokenMedico, { bloques: [tramo('07:00', '08:00', medico.consultorioB)] });
    expect(r.estado).toBe(204);
    expect(await libres(medico.consultorioA, 9)).toEqual([]);
    expect((await libres(medico.consultorioB, 9)).map((h) => h.inicio)).toEqual([horaCaracas(9, '07:00'), horaCaracas(9, '07:30')]);
    const lista = await llamar('GET', '/medico/horarios', tokenMedico);
    const bloquesDia = lista.cuerpo.flatMap((c: { bloques: { diaSemana: number }[] }) => c.bloques.filter((b) => b.diaSemana === dow));
    expect(bloquesDia).toHaveLength(1);
  });
});

describe('bloqueos', () => {
  it('no bloquea un tramo con citas y devuelve cuáles son', async () => {
    const cita = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(3, '09:00') });
    expect(cita.estado).toBe(201);
    const r = await llamar('POST', '/medico/bloqueos', tokenMedico, {
      desde: horaCaracas(3, '07:00'),
      hasta: horaCaracas(3, '13:00'),
      motivo: 'Guardia en el hospital',
    });
    expect(r.estado).toBe(409);
    expect(r.cuerpo.error).toBe('citas_en_el_tramo');
    expect(r.cuerpo.detalle).toHaveLength(1);
    expect(r.cuerpo.detalle[0]).toMatchObject({ id: cita.cuerpo.id, pacienteNombre: 'Paciente de prueba', estado: 'confirmada' });
    expect((await llamar('GET', '/medico/bloqueos', tokenMedico)).cuerpo).toEqual([]);
  });

  it('bloquea un tramo libre: sus horas desaparecen y vuelven al quitarlo', async () => {
    expect((await libres(medico.consultorioA, 4)).length).toBeGreaterThan(0);
    const r = await llamar('POST', '/medico/bloqueos', tokenMedico, {
      desde: horaCaracas(4, '00:00'),
      hasta: horaCaracas(5, '00:00'),
      motivo: 'Quirófano',
    });
    expect(r.estado).toBe(201);
    expect(await libres(medico.consultorioA, 4)).toEqual([]);
    expect(await libres(medico.consultorioB, 4)).toEqual([]);

    // Un segundo bloqueo que se cruza no entra.
    const otro = await llamar('POST', '/medico/bloqueos', tokenMedico, { desde: horaCaracas(4, '10:00'), hasta: horaCaracas(4, '11:00') });
    expect(otro.estado).toBe(409);
    expect(otro.cuerpo.error).toBe('bloqueo_solapado');

    const lista = await llamar('GET', '/medico/bloqueos', tokenMedico);
    expect(lista.cuerpo).toHaveLength(1);
    expect(lista.cuerpo[0].motivo).toBe('Quirófano');

    // Un paciente tampoco puede reservar ahí.
    const reserva = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(4, '08:00') });
    expect(reserva.estado).toBeGreaterThanOrEqual(400);

    expect((await llamar('DELETE', `/medico/bloqueos/${r.cuerpo.id}`, tokenOtro)).estado).toBe(404);
    expect((await llamar('DELETE', `/medico/bloqueos/${r.cuerpo.id}`, tokenMedico)).estado).toBe(204);
    expect((await libres(medico.consultorioA, 4)).length).toBeGreaterThan(0);
  });

  it('rechaza tramos al revés, ya pasados o demasiado largos', async () => {
    expect((await llamar('POST', '/medico/bloqueos', tokenMedico, { desde: horaCaracas(4, '12:00'), hasta: horaCaracas(4, '10:00') })).estado).toBe(400);
    expect((await llamar('POST', '/medico/bloqueos', tokenMedico, { desde: horaCaracas(-3, '08:00'), hasta: horaCaracas(-2, '08:00') })).estado).toBe(400);
    expect((await llamar('POST', '/medico/bloqueos', tokenMedico, { desde: horaCaracas(1, '08:00'), hasta: horaCaracas(100, '08:00') })).estado).toBe(400);
  });
});
