/**
 * Médicos en las sedes de una clínica (la clínica invita, el médico acepta) y ciudad del paciente que
 * no la indicó, tomada del lugar donde reserva.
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

async function sesionPara(id: string) {
  const token = randomBytes(32).toString('base64url');
  await entorno.pool.query(`insert into sesion (usuario_id, token_hash, expira_en) values ($1, $2, now() + interval '1 day')`, [
    id,
    createHash('sha256').update(token).digest('hex'),
  ]);
  return token;
}

/** Una clínica aprobada con una sede, y la sesión de quien la gestiona. */
async function crearClinica(nombre = 'Clínica Norte') {
  const id = randomUUID();
  const { rows: cl } = await entorno.pool.query<{ id: string }>(
    `insert into clinica (slug, nombre, estado) values ($1, $2, 'aprobado') returning id`,
    [`clinica-${id}`, nombre],
  );
  await entorno.pool.query(`insert into usuario (id, rol, nombre, correo, clave_hash) values ($1, 'negocio', 'Gerente', $2, 'sin-clave')`, [
    id,
    `negocio-${id}@prueba.local`,
  ]);
  await entorno.pool.query(`insert into negocio (usuario_id, tipo, clinica_id, rif, estado) values ($1, 'clinica', $2, 'J-12345678-9', 'aprobado')`, [
    id,
    cl[0].id,
  ]);
  const { rows: sede } = await entorno.pool.query<{ id: string }>(
    `insert into consultorio (nombre, direccion, ciudad, ubicacion, clinica_id)
     values ('Sede Centro', 'Av. Principal 1', 'Valencia', st_makepoint(-68.0, 10.16)::geography, $1) returning id`,
    [cl[0].id],
  );
  return { id, token: await sesionPara(id), sedeId: sede[0].id };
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

const avisos = async (usuarioId: string) =>
  (await entorno.pool.query<{ titulo: string; destino: string }>(`select titulo, destino from aviso where usuario_id = $1 order by creado_en`, [usuarioId]))
    .rows;

describe('médicos en las sedes de una clínica', () => {
  it('la clínica invita por correo, el médico acepta y la sede pasa a ser su consultorio', async () => {
    const clinica = await crearClinica();
    const medico = await crearMedico(entorno.pool, 'Dra. Sede');
    const tokenMedico = await sesionPara(medico.id);
    const correo = `MEDICO-${medico.id}@prueba.local`; // Sin distinguir mayúsculas.

    const invitada = await llamar('POST', `/negocio/sedes/${clinica.sedeId}/invitaciones`, clinica.token, { correo });
    expect(invitada.estado).toBe(201);
    expect(invitada.cuerpo[0].invitaciones).toEqual([expect.objectContaining({ nombre: 'Dra. Sede' })]);
    // Invitar otra vez no duplica ni vuelve a avisar.
    await llamar('POST', `/negocio/sedes/${clinica.sedeId}/invitaciones`, clinica.token, { correo });
    expect(await avisos(medico.id)).toEqual([{ titulo: 'Clínica Norte te invita a atender en su sede', destino: 'horarios' }]);

    const pendientes = (await llamar('GET', '/medico/invitaciones', tokenMedico)).cuerpo;
    expect(pendientes).toEqual([expect.objectContaining({ clinica: 'Clínica Norte', sede: 'Sede Centro', ciudad: 'Valencia' })]);

    expect((await llamar('POST', `/medico/invitaciones/${pendientes[0].id}/aceptar`, tokenMedico)).cuerpo).toEqual([]);
    const consultorios = (await llamar('GET', '/medico/consultorios', tokenMedico)).cuerpo;
    expect(consultorios.find((c: { clinica: string | null }) => c.clinica === 'Clínica Norte')).toMatchObject({
      nombre: 'Sede Centro',
      activo: true,
      compartido: true,
      quitado: false,
    });
    expect((await avisos(clinica.id)).map((a) => a.titulo)).toEqual(['Dra. Sede ya atiende en Sede Centro']);

    const equipo = (await llamar('GET', '/negocio/sedes/equipo', clinica.token)).cuerpo;
    expect(equipo[0]).toMatchObject({ sedeId: clinica.sedeId, invitaciones: [], medicos: [expect.objectContaining({ nombre: 'Dra. Sede', activo: true })] });

    // Ya atiende ahí: no se la invita de nuevo.
    const otra = await llamar('POST', `/negocio/sedes/${clinica.sedeId}/invitaciones`, clinica.token, { correo });
    expect(otra.estado).toBe(409);
    expect(otra.cuerpo.error).toBe('ya_atiende');
  });

  it('un correo que no es de un profesional, o una sede ajena, no sirven', async () => {
    const clinica = await crearClinica();
    const ajena = await crearClinica('Clínica Ajena');
    const paciente = await crearPaciente(entorno.pool);
    const r = await llamar('POST', `/negocio/sedes/${clinica.sedeId}/invitaciones`, clinica.token, { correo: `paciente-${paciente.id}@prueba.local` });
    expect(r.estado).toBe(404);
    expect(r.cuerpo.error).toBe('medico_no_encontrado');
    const medico = await crearMedico(entorno.pool);
    const r2 = await llamar('POST', `/negocio/sedes/${ajena.sedeId}/invitaciones`, clinica.token, { correo: `medico-${medico.id}@prueba.local` });
    expect(r2.estado).toBe(404);
    expect((await llamar('GET', '/medico/invitaciones', clinica.token)).estado).toBe(403);
  });

  it('el médico puede rechazar y la clínica retirar una invitación', async () => {
    const clinica = await crearClinica();
    const a = await crearMedico(entorno.pool, 'Dr. Rechaza');
    const b = await crearMedico(entorno.pool, 'Dr. Retirado');
    const tokenA = await sesionPara(a.id);
    const tokenB = await sesionPara(b.id);
    await llamar('POST', `/negocio/sedes/${clinica.sedeId}/invitaciones`, clinica.token, { correo: `medico-${a.id}@prueba.local` });
    const equipo = (await llamar('POST', `/negocio/sedes/${clinica.sedeId}/invitaciones`, clinica.token, { correo: `medico-${b.id}@prueba.local` })).cuerpo;

    const [deA] = (await llamar('GET', '/medico/invitaciones', tokenA)).cuerpo;
    expect((await llamar('POST', `/medico/invitaciones/${deA.id}/rechazar`, tokenA)).estado).toBe(200);
    expect((await avisos(clinica.id)).map((x) => x.titulo)).toEqual(['Dr. Rechaza no aceptó tu invitación']);
    expect((await llamar('POST', `/medico/invitaciones/${deA.id}/aceptar`, tokenA)).estado).toBe(404);

    const deB = equipo[0].invitaciones.find((i: { nombre: string }) => i.nombre === 'Dr. Retirado');
    expect((await llamar('POST', `/negocio/invitaciones/${deB.id}/retirar`, clinica.token)).estado).toBe(201);
    expect((await llamar('GET', '/medico/invitaciones', tokenB)).cuerpo).toEqual([]);
  });

  it('la clínica quita a un médico: no puede reactivar la sede hasta que lo invite de nuevo', async () => {
    const clinica = await crearClinica();
    const medico = await crearMedico(entorno.pool, 'Dr. Quitado');
    const token = await sesionPara(medico.id);
    const correo = `medico-${medico.id}@prueba.local`;
    await llamar('POST', `/negocio/sedes/${clinica.sedeId}/invitaciones`, clinica.token, { correo });
    const [inv] = (await llamar('GET', '/medico/invitaciones', token)).cuerpo;
    await llamar('POST', `/medico/invitaciones/${inv.id}/aceptar`, token);
    const [sede] = (await llamar('GET', '/negocio/sedes/equipo', clinica.token)).cuerpo;
    const mc = sede.medicos[0].medicoConsultorioId;

    expect((await llamar('POST', `/negocio/sedes/${clinica.sedeId}/medicos/${mc}/quitar`, clinica.token)).estado).toBe(201);
    const suyo = (await llamar('GET', '/medico/consultorios', token)).cuerpo.find((c: { medicoConsultorioId: string }) => c.medicoConsultorioId === mc);
    expect(suyo).toMatchObject({ activo: false, quitado: true });
    expect((await avisos(medico.id)).at(-1)?.titulo).toBe('Clínica Norte te quitó de una sede');

    const reactivar = await llamar('PUT', `/medico/consultorios/${mc}`, token, {
      nombre: suyo.nombre,
      direccion: suyo.direccion,
      ciudad: 'Valencia',
      lat: suyo.lat,
      lng: suyo.lng,
      precioUsd: null,
      activo: true,
    });
    expect(reactivar.estado).toBe(409);
    expect(reactivar.cuerpo.error).toBe('quitado_de_sede');

    // Nueva invitación aceptada: vuelve a estar activo en el mismo consultorio.
    await llamar('POST', `/negocio/sedes/${clinica.sedeId}/invitaciones`, clinica.token, { correo });
    const [nueva] = (await llamar('GET', '/medico/invitaciones', token)).cuerpo;
    await llamar('POST', `/medico/invitaciones/${nueva.id}/aceptar`, token);
    const otraVez = (await llamar('GET', '/medico/consultorios', token)).cuerpo.find((c: { medicoConsultorioId: string }) => c.medicoConsultorioId === mc);
    expect(otraVez).toMatchObject({ activo: true, quitado: false });
  });
});

describe('ciudad del paciente', () => {
  it('si no la indicó, toma la del lugar donde reserva; si la indicó, no se toca', async () => {
    const medico = await crearMedico(entorno.pool);
    await entorno.pool.query(
      `update consultorio set ciudad = 'Mérida', estado_region = 'Mérida'
        where id in (select consultorio_id from medico_consultorio where id = $1)`,
      [medico.consultorioA],
    );
    const sinCiudad = await crearPaciente(entorno.pool);
    const conCiudad = await crearPaciente(entorno.pool);
    await entorno.pool.query(`update paciente set ciudad = 'Caracas' where usuario_id = $1`, [conCiudad.id]);

    expect((await reservar(entorno.url, sinCiudad, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(2, '09:00') })).estado).toBe(201);
    expect((await reservar(entorno.url, conCiudad, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(2, '10:00') })).estado).toBe(201);

    const { rows } = await entorno.pool.query<{ usuario_id: string; ciudad: string; estado_region: string | null }>(
      `select usuario_id, ciudad, estado_region from paciente where usuario_id = any($1)`,
      [[sinCiudad.id, conCiudad.id]],
    );
    const de = (id: string) => rows.find((r) => r.usuario_id === id);
    expect(de(sinCiudad.id)).toMatchObject({ ciudad: 'Mérida', estado_region: 'Mérida' });
    expect(de(conCiudad.id)).toMatchObject({ ciudad: 'Caracas', estado_region: null });
  });
});
