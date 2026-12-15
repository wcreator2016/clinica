/**
 * Panel de métricas del piloto (docs/piloto.md, sección 5): solo para el equipo, solo cuentas, y las
 * búsquedas se guardan sin el texto ni la ubicación de quien busca.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearMedico, crearPaciente, Entorno, horaCaracas, prepararEntorno, reservar } from './utilidades';

let entorno: Entorno;

beforeAll(async () => {
  entorno = await prepararEntorno();
});
afterAll(async () => {
  await entorno?.cerrar();
});

async function crearAdmin() {
  const id = randomUUID();
  const token = randomBytes(32).toString('base64url');
  await entorno.pool.query(`insert into usuario (id, rol, nombre, correo, clave_hash) values ($1, 'admin', 'Equipo', $2, 'sin-clave')`, [
    id,
    `admin-${id}@prueba.local`,
  ]);
  await entorno.pool.query(`insert into sesion (usuario_id, token_hash, expira_en) values ($1, $2, now() + interval '1 day')`, [
    id,
    createHash('sha256').update(token).digest('hex'),
  ]);
  return token;
}

const obtener = async (ruta: string, token?: string) => {
  const r = await fetch(`${entorno.url}${ruta}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  return { estado: r.status, cuerpo: await r.json() };
};

describe('métricas del piloto', () => {
  it('cuenta atendidas, reservas, cierres, búsquedas y oferta de la zona', async () => {
    const ciudad = `Zona ${randomUUID().slice(0, 8)}`;
    const medico = await crearMedico(entorno.pool);
    await entorno.pool.query(
      `update consultorio set ciudad = $1 where id in (select consultorio_id from medico_consultorio where medico_id = $2)`,
      [ciudad, medico.id],
    );
    const paciente = await crearPaciente(entorno.pool);
    const atendida = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(1, '09:00') });
    const cancelada = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(1, '10:00') });
    expect(atendida.estado).toBe(201);
    // La atendida, como si hubiera sido hoy (el médico la marca después de la consulta).
    await entorno.pool.query(`update cita set estado = 'atendida', actor_final = 'medico', inicio = now() - interval '2 hours', fin = now() - interval '90 minutes' where id = $1`, [
      atendida.cuerpo.id,
    ]);
    await entorno.pool.query(`delete from ocupacion_agenda where cita_id = $1`, [atendida.cuerpo.id]);
    await entorno.pool.query(`update cita set estado = 'cancelada', actor_final = 'paciente' where id = $1`, [cancelada.cuerpo.id]);

    // Dos búsquedas en la zona: una con horas y otra a domicilio, sin nadie que vaya.
    await obtener(`/medicos?ciudad=${encodeURIComponent(ciudad)}&q=M%C3%A9dico%20de%20prueba`);
    await obtener(`/medicos?ciudad=${encodeURIComponent(ciudad)}&modalidad=domicilio`);
    // La búsqueda se guarda sin el texto escrito.
    const { rows: guardadas } = await entorno.pool.query(`select to_jsonb(b) as fila from busqueda b where ciudad = $1`, [ciudad]);
    expect(guardadas).toHaveLength(2);
    expect(JSON.stringify(guardadas)).not.toContain('Médico');
    expect(guardadas.map((g) => g.fila.con_texto).sort()).toEqual([false, true]);

    const admin = await crearAdmin();
    const r = await obtener(`/admin/metricas?ciudad=${encodeURIComponent(ciudad)}&semanas=4`, admin);
    expect(r.estado).toBe(200);
    expect(r.cuerpo.semanas).toHaveLength(4);
    const estaSemana = r.cuerpo.semanas.at(-1);
    expect(estaSemana).toMatchObject({ atendidas: 1, reservas: 2, busquedas: 2, sinDisponibilidad: 1 });
    expect(r.cuerpo.cierres).toEqual([{ estado: 'cancelada', actor: 'paciente', n: 1 }]);
    expect(r.cuerpo.oferta).toEqual({ visibles: 1, conHorario: 1 });
    expect(r.cuerpo.suscripciones).toMatchObject({ conPago: 1, renovaron: 0, vencidas: 0 });
    expect(r.cuerpo.sinOferta).toEqual([{ que: 'Cualquier profesional a domicilio', donde: ciudad, n: 1 }]);
    // Sin datos de nadie.
    expect(JSON.stringify(r.cuerpo)).not.toContain(paciente.id);
    expect(JSON.stringify(r.cuerpo)).not.toContain(medico.id);
  });

  it('solo el equipo de Sanu las ve', async () => {
    const paciente = await crearPaciente(entorno.pool);
    expect((await obtener('/admin/metricas', paciente.token)).estado).toBe(403);
    expect((await obtener('/admin/metricas')).estado).toBe(401);
  });

  it('un listado sin filtros no cuenta como búsqueda', async () => {
    const { rows: antes } = await entorno.pool.query<{ n: number }>(`select count(*)::int as n from busqueda`);
    await obtener('/medicos');
    const { rows: despues } = await entorno.pool.query<{ n: number }>(`select count(*)::int as n from busqueda`);
    expect(despues[0].n).toBe(antes[0].n);
  });
});
