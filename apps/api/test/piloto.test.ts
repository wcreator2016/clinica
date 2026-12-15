/**
 * Criterios de salida del piloto (docs/piloto.md, R3) que no cubren las otras pruebas: qué pasa con
 * las citas ya confirmadas cuando el profesional pausa un consultorio o se le vence la suscripción.
 */
import { createHash, randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearMedico, crearPaciente, Entorno, fechaCaracas, horaCaracas, prepararEntorno, reservar } from './utilidades';

let entorno: Entorno;

beforeAll(async () => {
  entorno = await prepararEntorno();
});
afterAll(async () => {
  await entorno?.cerrar();
});

async function pedir(metodo: string, ruta: string, token: string | null) {
  const r = await fetch(`${entorno.url}${ruta}`, {
    method: metodo,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  return { estado: r.status, cuerpo: await r.json() };
}

/** Sesión para un médico creado directamente en la base. */
async function sesionMedico(medicoId: string) {
  const token = randomBytes(32).toString('base64url');
  await entorno.pool.query(`insert into sesion (usuario_id, token_hash, expira_en) values ($1, $2, now() + interval '1 day')`, [
    medicoId,
    createHash('sha256').update(token).digest('hex'),
  ]);
  return token;
}

/** Lo que ven los dos de la cita: el paciente en «Mis citas» y el médico en su agenda de ese día. */
async function vistaDeAmbos(citaId: string, pacienteToken: string, medicoToken: string, dias: number) {
  const mias = await pedir('GET', '/citas/mias', pacienteToken);
  const agenda = await pedir('GET', `/medico/agenda?desde=${fechaCaracas(dias)}&dias=1`, medicoToken);
  const delPaciente = (mias.cuerpo as { id: string; estado: string }[]).find((c) => c.id === citaId);
  const delMedico = JSON.stringify(agenda.cuerpo).includes(citaId);
  return { delPaciente, delMedico };
}

const horasLibres = async (mc: string, dias: number) =>
  ((await pedir('GET', `/consultorios-medico/${mc}/disponibilidad?desde=${fechaCaracas(dias)}&dias=1`, null)).cuerpo as unknown[]).length;

describe('R3. Operación', () => {
  it('3.3 pausar un consultorio: no ofrece horas nuevas y la cita confirmada sigue para los dos', async () => {
    const medico = await crearMedico(entorno.pool);
    const paciente = await crearPaciente(entorno.pool);
    const token = await sesionMedico(medico.id);
    const cita = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(3, '09:00') });
    expect(cita.estado).toBe(201);
    expect(cita.cuerpo.estado).toBe('confirmada');

    await entorno.pool.query(`update medico_consultorio set activo = false where id = $1`, [medico.consultorioA]);

    expect(await horasLibres(medico.consultorioA, 3)).toBe(0);
    const otra = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(3, '10:00') });
    expect(otra.estado).toBeGreaterThanOrEqual(400);

    const { delPaciente, delMedico } = await vistaDeAmbos(cita.cuerpo.id, paciente.token, token, 3);
    expect(delPaciente?.estado).toBe('confirmada');
    expect(delMedico).toBe(true);
  });

  it('3.4 suscripción vencida: sale del directorio, no admite reservas y las confirmadas siguen para los dos', async () => {
    const medico = await crearMedico(entorno.pool);
    const paciente = await crearPaciente(entorno.pool);
    const token = await sesionMedico(medico.id);
    const cita = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(3, '09:00') });
    expect(cita.cuerpo.estado).toBe('confirmada');

    await entorno.pool.query(`update pago set periodo_hasta = current_date - 2, periodo_desde = current_date - 40 where medico_id = $1`, [
      medico.id,
    ]);

    const directorio = await pedir('GET', '/medicos', null);
    expect(JSON.stringify(directorio.cuerpo)).not.toContain(medico.id);
    expect(await horasLibres(medico.consultorioA, 3)).toBe(0);
    const otra = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(3, '10:00') });
    expect(otra.estado).toBeGreaterThanOrEqual(400);

    const { delPaciente, delMedico } = await vistaDeAmbos(cita.cuerpo.id, paciente.token, token, 3);
    expect(delPaciente?.estado).toBe('confirmada');
    expect(delMedico).toBe(true);
  });
});
