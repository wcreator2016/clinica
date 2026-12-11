/**
 * Respuestas de punta a punta (4.1 y 10.2): el médico propone otra hora para una cita confirmada
 * (que conserva la suya mientras el paciente decide), o la cancela; el paciente acepta o rechaza el
 * cambio. También las solicitudes pendientes de cuando había horas flexibles, que siguen funcionando
 * hasta vencer. Contra PostgreSQL real, a través de la API.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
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

process.env.CITAS_FLEXIBLES = 'activas';

let entorno: Entorno;
let medico: Medico;
let tokenMedico: string;

async function sesionPara(usuarioId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await entorno.pool.query(
    `insert into sesion (usuario_id, token_hash, expira_en) values ($1, $2, now() + interval '1 day')`,
    [usuarioId, createHash('sha256').update(token).digest('hex')],
  );
  return token;
}

async function post(ruta: string, token: string, cuerpo: unknown = {}, clave: string = randomUUID()) {
  const r = await fetch(`${entorno.url}${ruta}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'idempotency-key': clave },
    body: JSON.stringify(cuerpo),
  });
  return { estado: r.status, cuerpo: await r.json(), repetida: r.headers.get('idempotent-replayed') === 'true' };
}

async function get(ruta: string, token?: string) {
  const r = await fetch(`${entorno.url}${ruta}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  return r.json();
}

async function estadoCita(id: string) {
  const { rows } = await entorno.pool.query<{ estado: string; inicio: Date; version: number; actor_final: string | null }>(
    `select estado, inicio, version, actor_final from cita where id = $1`,
    [id],
  );
  return rows[0];
}

async function ocupacion(citaId: string): Promise<string | null> {
  const { rows } = await entorno.pool.query<{ desde: Date }>(
    `select lower(intervalo) as desde from ocupacion_agenda where cita_id = $1`,
    [citaId],
  );
  return rows[0]?.desde.toISOString() ?? null;
}

async function avisos(usuarioId: string, clave: string): Promise<number> {
  const { rowCount } = await entorno.pool.query(`select 1 from aviso where usuario_id = $1 and clave_evento = $2`, [
    usuarioId,
    clave,
  ]);
  return rowCount ?? 0;
}

/** Un paciente nuevo con una solicitud pendiente en una hora flexible del consultorio A. */
async function solicitud(dias: number, hora: string): Promise<{ paciente: Paciente; id: string; inicio: string }> {
  const paciente = await crearPaciente(entorno.pool);
  const inicio = horaCaracas(dias, hora);
  const r = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio });
  expect(r.estado).toBe(201);
  expect(r.cuerpo.estado).toBe('pendiente');
  return { paciente, id: r.cuerpo.id, inicio };
}

beforeAll(async () => {
  entorno = await prepararEntorno();
  medico = await crearMedico(entorno.pool);
  tokenMedico = await sesionPara(medico.id);
});

afterAll(async () => {
  await entorno?.cerrar();
});

describe('El médico responde una solicitud', () => {
  it('acepta: la cita queda confirmada, avisa al paciente y el reintento devuelve lo mismo', async () => {
    const { paciente, id } = await solicitud(2, '14:00');
    const clave = randomUUID();
    const r = await post(`/citas/${id}/aceptar`, tokenMedico, {}, clave);
    expect(r.estado).toBe(200);
    expect(r.cuerpo).toEqual({ id, estado: 'confirmada' });
    expect((await estadoCita(id)).estado).toBe('confirmada');
    expect(await avisos(paciente.id, `cita:${id}:v1:confirmada`)).toBe(1);

    const otra = await post(`/citas/${id}/aceptar`, tokenMedico, {}, clave);
    expect(otra.repetida).toBe(true);
    expect(otra.cuerpo).toEqual(r.cuerpo);

    // Una segunda aceptación con otra clave ya no aplica.
    const tarde = await post(`/citas/${id}/aceptar`, tokenMedico);
    expect(tarde.estado).toBe(409);
    expect(tarde.cuerpo.error).toBe('estado_no_permite');
  });

  it('otro médico no puede responder una solicitud que no es suya', async () => {
    const { id } = await solicitud(2, '14:30');
    const otro = await crearMedico(entorno.pool, 'Otro médico');
    const r = await post(`/citas/${id}/aceptar`, await sesionPara(otro.id));
    expect(r.estado).toBe(404);
    expect((await estadoCita(id)).estado).toBe('pendiente');
  });

  it('un paciente no puede aceptar solicitudes', async () => {
    const { paciente, id } = await solicitud(2, '15:00');
    const r = await post(`/citas/${id}/aceptar`, paciente.token);
    expect(r.estado).toBe(403);
  });

  it('declina: la cita queda rechazada, la hora se libera y el paciente recibe el motivo', async () => {
    const { paciente, id, inicio } = await solicitud(2, '15:30');
    const r = await post(`/citas/${id}/declinar`, tokenMedico, { motivo: 'Ese día no atiendo por la tarde' });
    expect(r.estado).toBe(200);
    expect(r.cuerpo.estado).toBe('rechazada');
    const cita = await estadoCita(id);
    expect(cita.estado).toBe('rechazada');
    expect(cita.actor_final).toBe('medico');
    expect(await ocupacion(id)).toBeNull();
    expect(await avisos(paciente.id, `cita:${id}:rechazada`)).toBe(1);

    const libres = await get(`/consultorios-medico/${medico.consultorioA}/disponibilidad?desde=${fechaCaracas(2)}&dias=1`);
    expect(libres.map((t: { inicio: string }) => t.inicio)).toContain(inicio);
  });

  it('con el plazo terminado, responder vence la cita y avisa «El plazo para responder terminó»', async () => {
    const { paciente, id } = await solicitud(2, '16:00');
    await entorno.pool.query(`update cita set vence_en = now() - interval '1 minute' where id = $1`, [id]);
    const r = await post(`/citas/${id}/aceptar`, tokenMedico);
    expect(r.estado).toBe(409);
    expect(r.cuerpo).toEqual({ error: 'plazo_terminado', mensaje: 'El plazo para responder terminó.' });
    // El vencimiento queda guardado aunque la respuesta sea un error.
    expect((await estadoCita(id)).estado).toBe('vencida');
    expect(await ocupacion(id)).toBeNull();
    expect(await avisos(paciente.id, `cita:${id}:vencida`)).toBe(1);
  });

  it('la lista del médico muestra la solicitud con su paciente y su plazo', async () => {
    const { id } = await solicitud(2, '16:30');
    const lista = await get('/medico/citas', tokenMedico);
    const fila = lista.find((c: { id: string }) => c.id === id);
    expect(fila).toMatchObject({ estado: 'pendiente', pacienteNombre: 'Paciente de prueba', consultorioNombre: 'Consultorio A' });
    expect(fila.venceEn).toBeTruthy();
    // Las solicitudes van primero.
    expect(lista[0].estado).toBe('pendiente');
  });
});

describe('El médico propone otra hora y el paciente responde', () => {
  it('proponer mueve la ocupación; aceptar confirma la nueva hora y sube la versión', async () => {
    const { paciente, id, inicio } = await solicitud(3, '14:00');
    const nueva = horaCaracas(3, '17:00');

    const horas = await get(`/medico/horas-libres?desde=${fechaCaracas(3)}&dias=1`, tokenMedico);
    expect(horas.map((h: { inicio: string }) => h.inicio)).toContain(nueva);
    expect(horas.map((h: { inicio: string }) => h.inicio)).not.toContain(inicio);

    const p = await post(`/citas/${id}/proponer`, tokenMedico, {
      medicoConsultorioId: medico.consultorioA,
      inicio: nueva,
      motivo: 'Tengo una cirugía a esa hora',
    });
    expect(p.estado).toBe(200);
    expect(p.cuerpo).toMatchObject({ id, estado: 'cambio_propuesto', inicio: nueva });
    expect(await ocupacion(id)).toBe(nueva);

    // La hora original queda libre; la propuesta, ocupada.
    const libres = await get(`/consultorios-medico/${medico.consultorioA}/disponibilidad?desde=${fechaCaracas(3)}&dias=1`);
    const inicios = libres.map((t: { inicio: string }) => t.inicio);
    expect(inicios).toContain(inicio);
    expect(inicios).not.toContain(nueva);

    // El paciente ve la propuesta en Mis citas.
    const mias = await get('/citas/mias', paciente.token);
    const mia = mias.find((c: { id: string }) => c.id === id);
    expect(mia.estado).toBe('cambio_propuesto');
    expect(new Date(mia.inicioPropuesto).toISOString()).toBe(nueva);
    expect(mia.motivoPropuesta).toBe('Tengo una cirugía a esa hora');

    const clave = randomUUID();
    const a = await post(`/citas/${id}/aceptar-cambio`, paciente.token, {}, clave);
    expect(a.estado).toBe(200);
    expect(a.cuerpo).toMatchObject({ id, estado: 'confirmada', inicio: nueva });
    const cita = await estadoCita(id);
    expect(cita.estado).toBe('confirmada');
    expect(cita.inicio.toISOString()).toBe(nueva);
    expect(cita.version).toBe(2);
    expect(await ocupacion(id)).toBe(nueva);
    expect(await avisos(paciente.id, `cita:${id}:v2:confirmada`)).toBe(1);

    const repetida = await post(`/citas/${id}/aceptar-cambio`, paciente.token, {}, clave);
    expect(repetida.repetida).toBe(true);
    expect(repetida.cuerpo).toEqual(a.cuerpo);
  });

  it('también se puede proponer sobre una cita flexible ya confirmada, incluso en otro consultorio', async () => {
    const { paciente, id } = await solicitud(3, '15:00');
    expect((await post(`/citas/${id}/aceptar`, tokenMedico)).estado).toBe(200);
    const nueva = horaCaracas(4, '08:45'); // consultorio B, turnos de 45 min
    const p = await post(`/citas/${id}/proponer`, tokenMedico, { medicoConsultorioId: medico.consultorioB, inicio: nueva });
    expect(p.estado).toBe(200);

    const a = await post(`/citas/${id}/aceptar-cambio`, paciente.token);
    expect(a.estado).toBe(200);
    const { rows } = await entorno.pool.query<{ medico_consultorio_id: string; fin: Date }>(
      `select medico_consultorio_id, fin from cita where id = $1`,
      [id],
    );
    expect(rows[0].medico_consultorio_id).toBe(medico.consultorioB);
    expect(rows[0].fin.toISOString()).toBe(horaCaracas(4, '09:30'));
  });

  it('una hora ya ocupada no se puede proponer, y la cita conserva su hora y su ocupación (caso 1)', async () => {
    const { id, inicio } = await solicitud(3, '15:30');
    const otro = await crearPaciente(entorno.pool);
    const ocupada = horaCaracas(3, '09:00');
    expect((await reservar(entorno.url, otro, { medicoConsultorioId: medico.consultorioA, inicio: ocupada })).estado).toBe(201);

    const p = await post(`/citas/${id}/proponer`, tokenMedico, { medicoConsultorioId: medico.consultorioA, inicio: ocupada });
    expect(p.estado).toBe(409);
    expect(p.cuerpo.error).toBe('hora_no_libre');
    expect((await estadoCita(id)).estado).toBe('pendiente');
    expect(await ocupacion(id)).toBe(inicio);
    const { rowCount } = await entorno.pool.query(`select 1 from cambio_cita where cita_id = $1`, [id]);
    expect(rowCount).toBe(0);
  });

  it('una hora fuera del horario del médico se rechaza', async () => {
    const { id } = await solicitud(3, '16:00');
    const fuera = await post(`/citas/${id}/proponer`, tokenMedico, {
      medicoConsultorioId: medico.consultorioA,
      inicio: horaCaracas(3, '13:00'),
    });
    expect(fuera.estado).toBe(422);
    expect(fuera.cuerpo.error).toBe('hora_no_disponible');
  });

  it('rechazar el cambio cancela la cita y libera la hora propuesta', async () => {
    const { paciente, id } = await solicitud(5, '14:00');
    const nueva = horaCaracas(5, '17:30');
    expect((await post(`/citas/${id}/proponer`, tokenMedico, { medicoConsultorioId: medico.consultorioA, inicio: nueva })).estado).toBe(200);

    const r = await post(`/citas/${id}/rechazar-cambio`, paciente.token);
    expect(r.estado).toBe(200);
    expect(r.cuerpo.estado).toBe('cancelada');
    const cita = await estadoCita(id);
    expect(cita.estado).toBe('cancelada');
    expect(cita.actor_final).toBe('paciente');
    expect(await ocupacion(id)).toBeNull();
    expect(await avisos(medico.id, `cita:${id}:cancelada`)).toBe(1);
    const { rows } = await entorno.pool.query<{ estado: string }>(`select estado from cambio_cita where cita_id = $1`, [id]);
    expect(rows[0].estado).toBe('rechazado');
  });

  it('aceptar el cambio con su plazo terminado vence la cita y avisa a los dos (caso 2)', async () => {
    const { paciente, id } = await solicitud(5, '14:30');
    expect(
      (await post(`/citas/${id}/proponer`, tokenMedico, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(5, '16:30') })).estado,
    ).toBe(200);
    await entorno.pool.query(`update cambio_cita set vence_en = now() - interval '1 second' where cita_id = $1`, [id]);

    const r = await post(`/citas/${id}/aceptar-cambio`, paciente.token);
    expect(r.estado).toBe(409);
    expect(r.cuerpo.error).toBe('plazo_terminado');
    expect((await estadoCita(id)).estado).toBe('vencida');
    expect(await ocupacion(id)).toBeNull();
    expect(await avisos(paciente.id, `cita:${id}:vencida`)).toBe(1);
    expect(await avisos(medico.id, `cita:${id}:vencida`)).toBe(1);
  });

  it('otro paciente no puede responder un cambio que no es suyo', async () => {
    const { id } = await solicitud(5, '15:00');
    expect(
      (await post(`/citas/${id}/proponer`, tokenMedico, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(5, '15:30') })).estado,
    ).toBe(200);
    const ajeno = await crearPaciente(entorno.pool);
    expect((await post(`/citas/${id}/aceptar-cambio`, ajeno.token)).estado).toBe(404);
    expect((await estadoCita(id)).estado).toBe('cambio_propuesto');
  });

  it('cinco aceptaciones simultáneas del mismo cambio: solo una se aplica', async () => {
    const { paciente, id } = await solicitud(6, '14:00');
    expect(
      (await post(`/citas/${id}/proponer`, tokenMedico, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(6, '16:00') })).estado,
    ).toBe(200);
    const respuestas = await Promise.all(
      Array.from({ length: 5 }, () => post(`/citas/${id}/aceptar-cambio`, paciente.token)),
    );
    expect(respuestas.filter((r) => r.estado === 200)).toHaveLength(1);
    expect(respuestas.filter((r) => r.estado === 409)).toHaveLength(4);
    expect((await estadoCita(id)).version).toBe(2);
  });
});

/** Un paciente nuevo con una cita confirmada en una hora del consultorio A. */
async function confirmada(dias: number, hora: string): Promise<{ paciente: Paciente; id: string; inicio: string }> {
  const paciente = await crearPaciente(entorno.pool);
  const inicio = horaCaracas(dias, hora);
  const r = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio });
  expect(r.estado).toBe(201);
  expect(r.cuerpo.estado).toBe('confirmada');
  return { paciente, id: r.cuerpo.id, inicio };
}

async function apartado(citaId: string): Promise<string | null> {
  const { rows } = await entorno.pool.query<{ desde: Date }>(
    `select lower(o.intervalo) as desde from ocupacion_agenda o join cambio_cita cc on cc.id = o.cambio_id where cc.cita_id = $1`,
    [citaId],
  );
  return rows[0]?.desde.toISOString() ?? null;
}

async function libre(dias: number, inicio: string): Promise<boolean> {
  const lista: { inicio: string }[] = await get(
    `/consultorios-medico/${medico.consultorioA}/disponibilidad?desde=${fechaCaracas(dias)}&dias=1`,
  );
  return lista.some((h) => h.inicio === inicio);
}

describe('Cambio de hora en una cita confirmada: conserva la suya hasta que el paciente acepte', () => {
  it('proponer aparta la hora nueva sin soltar la original; aceptar mueve la cita y suelta la vieja', async () => {
    const { paciente, id, inicio } = await confirmada(10, '08:00');
    const nueva = horaCaracas(10, '11:00');
    const p = await post(`/citas/${id}/proponer`, tokenMedico, { medicoConsultorioId: medico.consultorioA, inicio: nueva });
    expect(p.estado).toBe(200);
    expect(p.cuerpo.estado).toBe('cambio_propuesto');
    expect(await ocupacion(id)).toBe(inicio);
    expect(await apartado(id)).toBe(nueva);
    expect(await libre(10, inicio)).toBe(false);
    expect(await libre(10, nueva)).toBe(false);
    // En la agenda del médico sigue en su hora hasta que el paciente acepte.
    const agenda: { id: string; inicio: string; conservaHora: boolean }[] = await get(`/medico/agenda?desde=${fechaCaracas(10)}`, tokenMedico);
    expect(agenda.find((x) => x.id === id)).toMatchObject({ inicio, conservaHora: true });

    const a = await post(`/citas/${id}/aceptar-cambio`, paciente.token);
    expect(a.estado).toBe(200);
    const cita = await estadoCita(id);
    expect(cita.estado).toBe('confirmada');
    expect(cita.inicio.toISOString()).toBe(nueva);
    expect(await ocupacion(id)).toBe(nueva);
    expect(await apartado(id)).toBeNull();
    expect(await libre(10, inicio)).toBe(true);
  });

  it('rechazar mantiene la cita confirmada en su hora y libera la propuesta', async () => {
    const { paciente, id, inicio } = await confirmada(10, '08:30');
    const nueva = horaCaracas(10, '10:30');
    expect((await post(`/citas/${id}/proponer`, tokenMedico, { medicoConsultorioId: medico.consultorioA, inicio: nueva })).estado).toBe(200);

    const r = await post(`/citas/${id}/rechazar-cambio`, paciente.token);
    expect(r.estado).toBe(200);
    expect(r.cuerpo.estado).toBe('confirmada');
    const cita = await estadoCita(id);
    expect(cita.estado).toBe('confirmada');
    expect(cita.inicio.toISOString()).toBe(inicio);
    expect(await ocupacion(id)).toBe(inicio);
    expect(await apartado(id)).toBeNull();
    expect(await libre(10, nueva)).toBe(true);
    expect(await avisos(medico.id, `cambio:${(await cambioDe(id)).id}:rechazado`)).toBe(1);
  });

  it('si el paciente no responde a tiempo, la cita sigue confirmada en su hora y se avisa a los dos', async () => {
    const { paciente, id, inicio } = await confirmada(10, '09:00');
    const nueva = horaCaracas(10, '10:00');
    expect((await post(`/citas/${id}/proponer`, tokenMedico, { medicoConsultorioId: medico.consultorioA, inicio: nueva })).estado).toBe(200);
    await entorno.pool.query(`update cambio_cita set vence_en = now() - interval '1 second' where cita_id = $1`, [id]);

    expect(await libre(10, nueva)).toBe(true);
    expect(await libre(10, inicio)).toBe(false);
    const r = await post(`/citas/${id}/aceptar-cambio`, paciente.token);
    expect(r.estado).toBe(409);
    expect(r.cuerpo.error).toBe('plazo_terminado');
    const cita = await estadoCita(id);
    expect(cita.estado).toBe('confirmada');
    expect(cita.inicio.toISOString()).toBe(inicio);
    expect(await ocupacion(id)).toBe(inicio);
    expect(await apartado(id)).toBeNull();
    const { id: cambioId } = await cambioDe(id);
    expect(await avisos(paciente.id, `cambio:${cambioId}:vencido`)).toBe(1);
    expect(await avisos(medico.id, `cambio:${cambioId}:vencido`)).toBe(1);
  });

  it('cancelar con un cambio pendiente suelta las dos horas', async () => {
    const { id, inicio } = await confirmada(11, '08:00');
    const nueva = horaCaracas(11, '11:00');
    expect((await post(`/citas/${id}/proponer`, tokenMedico, { medicoConsultorioId: medico.consultorioA, inicio: nueva })).estado).toBe(200);
    const c = await post(`/citas/${id}/cancelar-medico`, tokenMedico, { motivo: 'Tengo un congreso ese día.' });
    expect(c.estado).toBe(200);
    expect(await ocupacion(id)).toBeNull();
    expect(await apartado(id)).toBeNull();
    expect(await libre(11, inicio)).toBe(true);
    expect(await libre(11, nueva)).toBe(true);
  });

  it('no se puede proponer sobre una hora ya ocupada por otra cita', async () => {
    const { id } = await confirmada(11, '08:30');
    const otra = await confirmada(11, '09:30');
    const p = await post(`/citas/${id}/proponer`, tokenMedico, { medicoConsultorioId: medico.consultorioA, inicio: otra.inicio });
    expect(p.estado).toBe(409);
    expect(p.cuerpo.error).toBe('hora_no_libre');
    expect((await estadoCita(id)).estado).toBe('confirmada');
  });

  it('con la cita a menos de 2 horas ya no se puede proponer: solo cancelar', async () => {
    const { id } = await confirmada(10, '09:30');
    await entorno.pool.query(`update cita set inicio = now() + interval '90 minutes', fin = now() + interval '120 minutes' where id = $1`, [id]);
    const p = await post(`/citas/${id}/proponer`, tokenMedico, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(11, '10:30') });
    expect(p.estado).toBe(422);
    expect(p.cuerpo.error).toBe('antelacion_insuficiente');
  });
});

async function cambioDe(citaId: string) {
  const { rows } = await entorno.pool.query<{ id: string }>(`select id from cambio_cita where cita_id = $1 order by creado_en desc limit 1`, [citaId]);
  return rows[0];
}

describe('Cancelar con motivo, marcar resultado y agenda del médico', () => {
  it('el médico cancela con motivo: se libera la hora, se retira la propuesta y se avisa al paciente', async () => {
    const { paciente, id } = await solicitud(7, '14:00');
    expect(
      (await post(`/citas/${id}/proponer`, tokenMedico, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(7, '15:00') })).estado,
    ).toBe(200);

    // Sin motivo no se puede.
    const sinMotivo = await post(`/citas/${id}/cancelar-medico`, tokenMedico, {});
    expect(sinMotivo.estado).toBe(400);
    expect(sinMotivo.cuerpo.error).toBe('datos_invalidos');

    const r = await post(`/citas/${id}/cancelar-medico`, tokenMedico, { motivo: 'Emergencia en el hospital' });
    expect(r.estado).toBe(200);
    expect(r.cuerpo.estado).toBe('cancelada');
    const cita = await estadoCita(id);
    expect(cita.estado).toBe('cancelada');
    expect(cita.actor_final).toBe('medico');
    expect(await ocupacion(id)).toBeNull();
    const { rows } = await entorno.pool.query<{ estado: string }>(`select estado from cambio_cita where cita_id = $1`, [id]);
    expect(rows[0].estado).toBe('retirado');
    expect(await avisos(paciente.id, `cita:${id}:cancelada`)).toBe(1);

    const mias = await get('/citas/mias', paciente.token);
    expect(mias.find((c: { id: string }) => c.id === id).motivoFinal).toBe('Emergencia en el hospital');
  });

  it('el médico puede cancelar también una hora automática, aunque falten menos de 2 horas', async () => {
    const paciente = await crearPaciente(entorno.pool);
    const r = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(7, '09:00') });
    expect(r.cuerpo.estado).toBe('confirmada');
    await entorno.pool.query(
      `update ocupacion_agenda set intervalo = tstzrange(now() + interval '30 minutes', now() + interval '60 minutes', '[)') where cita_id = $1`,
      [r.cuerpo.id],
    );
    const c = await post(`/citas/${r.cuerpo.id}/cancelar-medico`, tokenMedico, { motivo: 'Corte de luz en el consultorio' });
    expect(c.estado).toBe(200);
  });

  it('otro médico no puede cancelar la cita', async () => {
    const { id } = await solicitud(7, '16:00');
    const otro = await crearMedico(entorno.pool, 'Otro médico más');
    const r = await post(`/citas/${id}/cancelar-medico`, await sesionPara(otro.id), { motivo: 'No es mía' });
    expect(r.estado).toBe(404);
    expect((await estadoCita(id)).estado).toBe('pendiente');
  });

  it('marcar resultado: solo en confirmadas y una vez llegada la hora', async () => {
    const paciente = await crearPaciente(entorno.pool);
    const r = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(7, '10:00') });
    const id = r.cuerpo.id;

    const antes = await post(`/citas/${id}/resultado`, tokenMedico, { resultado: 'atendida' });
    expect(antes.estado).toBe(422);
    expect(antes.cuerpo.error).toBe('antes_de_tiempo');

    // La consulta ya empezó.
    await entorno.pool.query(
      `update cita set inicio = now() - interval '20 minutes', fin = now() + interval '10 minutes' where id = $1`,
      [id],
    );
    const malo = await post(`/citas/${id}/resultado`, tokenMedico, { resultado: 'otra_cosa' });
    expect(malo.estado).toBe(400);

    const ok = await post(`/citas/${id}/resultado`, tokenMedico, { resultado: 'no_asistio' });
    expect(ok.estado).toBe(200);
    expect(ok.cuerpo).toEqual({ id, estado: 'no_asistio' });
    expect((await estadoCita(id)).estado).toBe('no_asistio');

    // Una vez marcada, no se cambia.
    const otra = await post(`/citas/${id}/resultado`, tokenMedico, { resultado: 'atendida' });
    expect(otra.estado).toBe(409);
  });

  it('la agenda muestra las citas del día en orden y en la hora propuesta, sin canceladas', async () => {
    const dia = 8;
    const p1 = await crearPaciente(entorno.pool);
    const auto = await reservar(entorno.url, p1, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(dia, '11:00') });
    const { id: flexible } = await solicitud(dia, '14:00');
    const { id: movida } = await solicitud(dia, '14:30');
    expect(
      (await post(`/citas/${movida}/proponer`, tokenMedico, { medicoConsultorioId: medico.consultorioB, inicio: horaCaracas(dia, '08:00') })).estado,
    ).toBe(200);
    const { id: cancelada } = await solicitud(dia, '15:00');
    expect((await post(`/citas/${cancelada}/cancelar-medico`, tokenMedico, { motivo: 'Agenda llena' })).estado).toBe(200);

    const agenda = await get(`/medico/agenda?desde=${fechaCaracas(dia)}`, tokenMedico);
    expect(agenda.map((c: { id: string }) => c.id)).toEqual([movida, auto.cuerpo.id, flexible]);
    expect(agenda[0]).toMatchObject({ estado: 'cambio_propuesto', consultorioPropuesto: 'Consultorio B' });

    // Otro día no las incluye; varios días sí.
    expect(await get(`/medico/agenda?desde=${fechaCaracas(dia + 1)}`, tokenMedico)).toEqual([]);
    const semana = await get(`/medico/agenda?desde=${fechaCaracas(dia - 1)}&dias=3`, tokenMedico);
    expect(semana.length).toBeGreaterThanOrEqual(3);
  });
});
