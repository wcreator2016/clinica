/**
 * Prueba técnica 1 (docs/proyecto.md, 9.4): reservas simultáneas del mismo turno
 * contra PostgreSQL real, a través de la API.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  crearMedico,
  crearPaciente,
  Entorno,
  fechaCaracas,
  horaCaracas,
  Medico,
  prepararEntorno,
  reservar,
} from './utilidades';
import { TareaVencimientos } from '../src/citas/tarea-vencimientos';

let entorno: Entorno;
let medico: Medico;

// Estas pruebas cubren también las horas flexibles, apagadas por defecto en la beta.
process.env.CITAS_FLEXIBLES = 'activas';

beforeAll(async () => {
  entorno = await prepararEntorno();
  medico = await crearMedico(entorno.pool);
});

afterAll(async () => {
  await entorno?.cerrar();
});

/** Ocupaciones del médico que se solapan con [inicio, fin). */
async function ocupacionesEn(inicio: string, fin: string): Promise<number> {
  const { rows } = await entorno.pool.query<{ total: number }>(
    `select count(*)::int as total from ocupacion_agenda
      where medico_id = $1 and intervalo && tstzrange($2, $3, '[)')`,
    [medico.id, inicio, fin],
  );
  return rows[0].total;
}

describe('Prueba 1: reservas simultáneas del mismo turno', () => {
  it('50 pacientes piden la misma hora a la vez: solo uno la consigue', async () => {
    const pacientes = await Promise.all(Array.from({ length: 50 }, () => crearPaciente(entorno.pool)));
    const inicio = horaCaracas(1, '10:00');

    const respuestas = await Promise.all(
      pacientes.map((p) => reservar(entorno.url, p, { medicoConsultorioId: medico.consultorioA, inicio })),
    );

    const ganadoras = respuestas.filter((r) => r.estado === 201);
    const perdedoras = respuestas.filter((r) => r.estado === 409);
    expect(ganadoras).toHaveLength(1);
    expect(ganadoras[0].cuerpo.estado).toBe('confirmada');
    expect(perdedoras).toHaveLength(49);
    for (const r of perdedoras) {
      expect(r.cuerpo.error).toBe('turno_ocupado');
      expect(r.cuerpo.mensaje).toBe('Esta hora acaba de ocuparse. Elige otra, por favor.');
    }
    expect(await ocupacionesEn(inicio, horaCaracas(1, '10:30'))).toBe(1);

    const { rows } = await entorno.pool.query<{ total: number }>(
      `select count(*)::int as total from cita where medico_id = $1 and inicio = $2`,
      [medico.id, inicio],
    );
    expect(rows[0].total).toBe(1);
  });

  it('el mismo paciente reintenta 10 veces con la misma clave: una sola cita y la misma respuesta', async () => {
    const paciente = await crearPaciente(entorno.pool);
    const clave = randomUUID();
    const datos = { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(1, '10:30') };

    const respuestas = await Promise.all(
      Array.from({ length: 10 }, () => reservar(entorno.url, paciente, datos, clave)),
    );

    expect(respuestas.every((r) => r.estado === 201)).toBe(true);
    const ids = new Set(respuestas.map((r) => r.cuerpo.id));
    expect(ids.size).toBe(1);
    expect(respuestas.filter((r) => r.repetida)).toHaveLength(9);

    const { rows } = await entorno.pool.query<{ total: number }>(
      `select count(*)::int as total from cita where paciente_id = $1`,
      [paciente.id],
    );
    expect(rows[0].total).toBe(1);

    // La misma clave con otros datos se rechaza.
    const otra = await reservar(
      entorno.url,
      paciente,
      { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(1, '11:00') },
      clave,
    );
    expect(otra.estado).toBe(422);
    expect(otra.cuerpo.error).toBe('clave_idempotencia_reutilizada');
  });

  it('un paciente con 2 citas activas pide dos horas a la vez: solo entra una (máximo 3)', async () => {
    const paciente = await crearPaciente(entorno.pool);
    for (const hora of ['08:00', '08:30']) {
      const r = await reservar(entorno.url, paciente, {
        medicoConsultorioId: medico.consultorioA,
        inicio: horaCaracas(2, hora),
      });
      expect(r.estado).toBe(201);
    }

    const [r1, r2] = await Promise.all(
      ['09:00', '09:30'].map((hora) =>
        reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(2, hora) }),
      ),
    );
    const estados = [r1.estado, r2.estado].sort();
    expect(estados).toEqual([201, 409]);
    const rechazada = r1.estado === 409 ? r1 : r2;
    expect(rechazada.cuerpo.error).toBe('limite_citas');

    const { rows } = await entorno.pool.query<{ total: number }>(
      `select count(*)::int as total from cita where paciente_id = $1 and estado = 'confirmada'`,
      [paciente.id],
    );
    expect(rows[0].total).toBe(3);
  });

  it('un turno que se solapa en parte, en otro consultorio del mismo médico, se rechaza', async () => {
    const [p1, p2] = await Promise.all([crearPaciente(entorno.pool), crearPaciente(entorno.pool)]);
    // A: 09:00–09:30. B tiene turnos de 45 min: 08:45–09:30 se solapa.
    const enA = await reservar(entorno.url, p1, {
      medicoConsultorioId: medico.consultorioA,
      inicio: horaCaracas(3, '09:00'),
    });
    expect(enA.estado).toBe(201);

    const enB = await reservar(entorno.url, p2, {
      medicoConsultorioId: medico.consultorioB,
      inicio: horaCaracas(3, '08:45'),
    });
    expect(enB.estado).toBe(409);
    expect(enB.cuerpo.error).toBe('turno_ocupado');
  });

  it('caso 7: con la tarea de vencimientos parada, una solicitud vencida libera la hora al reservar', async () => {
    const [solicitante, siguiente] = await Promise.all([crearPaciente(entorno.pool), crearPaciente(entorno.pool)]);
    const inicio = horaCaracas(1, '15:00');

    const solicitud = await reservar(entorno.url, solicitante, { medicoConsultorioId: medico.consultorioA, inicio });
    expect(solicitud.estado).toBe(201);
    expect(solicitud.cuerpo.estado).toBe('pendiente');

    // Mientras está pendiente, la hora no aparece libre.
    const antes = await fetch(
      `${entorno.url}/consultorios-medico/${medico.consultorioA}/disponibilidad?desde=${fechaCaracas(1)}&dias=1`,
    ).then((r) => r.json());
    expect(antes.map((t: { inicio: string }) => t.inicio)).not.toContain(inicio);

    // El médico no respondió y la tarea programada no ha pasado: el plazo ya terminó.
    await entorno.pool.query(`update cita set vence_en = now() - interval '1 minute' where id = $1`, [
      solicitud.cuerpo.id,
    ]);

    // La lista de horas libres ya la muestra libre.
    const despues = await fetch(
      `${entorno.url}/consultorios-medico/${medico.consultorioA}/disponibilidad?desde=${fechaCaracas(1)}&dias=1`,
    ).then((r) => r.json());
    expect(despues.map((t: { inicio: string }) => t.inicio)).toContain(inicio);

    // Otro paciente la pide y la consigue.
    const nueva = await reservar(entorno.url, siguiente, { medicoConsultorioId: medico.consultorioA, inicio });
    expect(nueva.estado).toBe(201);

    const { rows } = await entorno.pool.query<{ estado: string; actor_final: string }>(
      `select estado, actor_final from cita where id = $1`,
      [solicitud.cuerpo.id],
    );
    expect(rows[0]).toEqual({ estado: 'vencida', actor_final: 'sistema' });

    const aviso = await entorno.pool.query(`select 1 from aviso where usuario_id = $1 and clave_evento = $2`, [
      solicitante.id,
      `cita:${solicitud.cuerpo.id}:vencida`,
    ]);
    expect(aviso.rowCount).toBe(1);
    expect(await ocupacionesEn(inicio, horaCaracas(1, '15:30'))).toBe(1);
  });

  it('la tarea de vencimientos vence una solicitud aunque nadie vuelva a pedir esa hora, y no repite el aviso', async () => {
    const paciente = await crearPaciente(entorno.pool);
    const inicio = horaCaracas(1, '16:00');
    const solicitud = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio });
    expect(solicitud.estado).toBe(201);
    expect(solicitud.cuerpo.estado).toBe('pendiente');

    const tarea = entorno.app.get(TareaVencimientos);
    // Con el plazo aún abierto, la tarea no la toca.
    await tarea.pasar();
    const pendiente = await entorno.pool.query<{ estado: string }>(`select estado from cita where id = $1`, [
      solicitud.cuerpo.id,
    ]);
    expect(pendiente.rows[0].estado).toBe('pendiente');

    await entorno.pool.query(`update cita set vence_en = now() - interval '1 minute' where id = $1`, [
      solicitud.cuerpo.id,
    ]);
    expect(await tarea.pasar()).toBeGreaterThanOrEqual(1);

    const { rows } = await entorno.pool.query<{ estado: string; actor_final: string }>(
      `select estado, actor_final from cita where id = $1`,
      [solicitud.cuerpo.id],
    );
    expect(rows[0]).toEqual({ estado: 'vencida', actor_final: 'sistema' });
    expect(await ocupacionesEn(inicio, horaCaracas(1, '16:30'))).toBe(0);

    // Una segunda pasada no la vuelve a vencer ni repite el aviso.
    await tarea.pasar();
    const avisos = await entorno.pool.query(`select 1 from aviso where usuario_id = $1 and clave_evento = $2`, [
      paciente.id,
      `cita:${solicitud.cuerpo.id}:vencida`,
    ]);
    expect(avisos.rowCount).toBe(1);

    // El paciente la ve como vencida en Mis citas.
    const mias = await fetch(`${entorno.url}/citas/mias`, {
      headers: { authorization: `Bearer ${paciente.token}` },
    }).then((r) => r.json());
    expect(mias.find((c: { id: string }) => c.id === solicitud.cuerpo.id)?.estado).toBe('vencida');
  });

  it('cancelar con más de 2 horas libera la hora; la misma clave devuelve el mismo resultado', async () => {
    const [p1, p2] = await Promise.all([crearPaciente(entorno.pool), crearPaciente(entorno.pool)]);
    const inicio = horaCaracas(4, '11:00');
    const cita = await reservar(entorno.url, p1, { medicoConsultorioId: medico.consultorioA, inicio });
    expect(cita.estado).toBe(201);

    const clave = randomUUID();
    const cancelar = () =>
      fetch(`${entorno.url}/citas/${cita.cuerpo.id}/cancelar`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${p1.token}`,
          'idempotency-key': clave,
        },
        body: JSON.stringify({ motivo: 'No puedo asistir' }),
      });
    const [c1, c2] = await Promise.all([cancelar(), cancelar()]);
    expect([c1.status, c2.status]).toEqual([200, 200]);

    const otra = await reservar(entorno.url, p2, { medicoConsultorioId: medico.consultorioA, inicio });
    expect(otra.estado).toBe(201);
  });

  it('reprogramar: cambia de hora aunque tenga el cupo lleno, y si la nueva hora falla conserva la anterior', async () => {
    const otroMedico = await crearMedico(entorno.pool);
    const [paciente, rival] = await Promise.all([crearPaciente(entorno.pool), crearPaciente(entorno.pool)]);
    const pedirHora = (p: typeof paciente, dia: number, hora: string, extra: { motivoConsulta?: string; reemplaza?: string } = {}) =>
      reservar(entorno.url, p, { medicoConsultorioId: otroMedico.consultorioA, inicio: horaCaracas(dia, hora), ...extra });
    const estadoDe = async (id: string) =>
      (await entorno.pool.query<{ estado: string }>(`select estado from cita where id = $1`, [id])).rows[0].estado;

    const primera = await pedirHora(paciente, 5, '08:00', { motivoConsulta: 'Control' });
    for (const hora of ['08:30', '09:00']) expect((await pedirHora(paciente, 5, hora)).estado).toBe(201);
    expect((await pedirHora(rival, 5, '10:00')).estado).toBe(201);

    // La hora nueva está ocupada: no se pierde la que tenía.
    const ocupada = await pedirHora(paciente, 5, '10:00', { reemplaza: primera.cuerpo.id });
    expect(ocupada.cuerpo.error).toBe('turno_ocupado');
    expect(await estadoDe(primera.cuerpo.id)).toBe('confirmada');

    // La cita de otra persona no se puede cambiar.
    const ajena = await pedirHora(rival, 5, '10:30', { reemplaza: primera.cuerpo.id });
    expect(ajena.estado).toBe(404);

    // Ni pasar la cita a otro profesional.
    const distinto = await reservar(entorno.url, paciente, {
      medicoConsultorioId: medico.consultorioA,
      inicio: horaCaracas(5, '10:30'),
      reemplaza: primera.cuerpo.id,
    });
    expect(distinto.cuerpo.error).toBe('otro_profesional');
    expect(await estadoDe(primera.cuerpo.id)).toBe('confirmada');

    const nueva = await pedirHora(paciente, 5, '10:30', { reemplaza: primera.cuerpo.id });
    expect(nueva.estado).toBe(201);
    expect(await estadoDe(primera.cuerpo.id)).toBe('cancelada');
    const { rows } = await entorno.pool.query(`select motivo_consulta from cita where id = $1`, [nueva.cuerpo.id]);
    expect(rows[0].motivo_consulta).toBe('Control');
    // La hora anterior queda libre para los demás.
    expect((await pedirHora(rival, 5, '08:00')).estado).toBe(201);
  });

  it('rechaza horas fuera del horario y sin la antelación mínima', async () => {
    const paciente = await crearPaciente(entorno.pool);
    const fuera = await reservar(entorno.url, paciente, {
      medicoConsultorioId: medico.consultorioA,
      inicio: horaCaracas(1, '13:00'),
    });
    expect(fuera.estado).toBe(422);
    expect(fuera.cuerpo.error).toBe('hora_no_disponible');

    const desalineada = await reservar(entorno.url, paciente, {
      medicoConsultorioId: medico.consultorioA,
      inicio: horaCaracas(1, '10:10'),
    });
    expect(desalineada.cuerpo.error).toBe('hora_no_disponible');

    const sinClave = await fetch(`${entorno.url}/citas`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${paciente.token}` },
      body: JSON.stringify({ medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(1, '11:30') }),
    });
    expect(sinClave.status).toBe(400);
  });
});

describe('Beta: horas flexibles apagadas', () => {
  it('no aparecen libres y no se pueden pedir; las automáticas siguen igual', async () => {
    delete process.env.CITAS_FLEXIBLES;
    try {
      const paciente = await crearPaciente(entorno.pool);
      const horas = await fetch(
        `${entorno.url}/consultorios-medico/${medico.consultorioA}/disponibilidad?desde=${fechaCaracas(2)}&dias=1`,
      ).then((r) => r.json());
      const tipos = new Set(horas.map((t: { tipo: string }) => t.tipo));
      expect([...tipos]).toEqual(['automatica']);

      const flexible = await reservar(entorno.url, paciente, {
        medicoConsultorioId: medico.consultorioA,
        inicio: horaCaracas(2, '16:00'),
      });
      expect(flexible.estado).toBe(422);
      expect(flexible.cuerpo.error).toBe('flexible_no_disponible');

      const automatica = await reservar(entorno.url, paciente, {
        medicoConsultorioId: medico.consultorioA,
        inicio: horaCaracas(2, '11:30'),
      });
      expect(automatica.estado).toBe(201);
      expect(automatica.cuerpo.estado).toBe('confirmada');
    } finally {
      process.env.CITAS_FLEXIBLES = 'activas';
    }
  });
});

describe('Cuentas', () => {
  it('registro, inicio de sesión y sesión inválida', async () => {
    const correo = `ana-${randomUUID()}@prueba.local`;
    const alta = await fetch(`${entorno.url}/auth/registro`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nombre: 'Paciente Prueba', correo, clave: 'una-clave-larga', cedula: 'V-12345678' }),
    });
    expect(alta.status).toBe(201);

    const repetida = await fetch(`${entorno.url}/auth/registro`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nombre: 'Otra', correo: correo.toUpperCase(), clave: 'una-clave-larga' }),
    });
    expect(repetida.status).toBe(409);

    const mala = await fetch(`${entorno.url}/auth/sesion`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ correo, clave: 'incorrecta' }),
    });
    expect(mala.status).toBe(401);

    const buena = await fetch(`${entorno.url}/auth/sesion`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ correo, clave: 'una-clave-larga' }),
    }).then((r) => r.json());
    const yo = await fetch(`${entorno.url}/auth/yo`, { headers: { authorization: `Bearer ${buena.token}` } });
    expect(yo.status).toBe(200);
    expect((await yo.json()).rol).toBe('paciente');

    const sinToken = await fetch(`${entorno.url}/citas/mias`);
    expect(sinToken.status).toBe(401);
  });
});
