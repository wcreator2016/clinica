/**
 * Soporte del equipo de Sanu: cada usuario tiene una conversación con el equipo, que todos los
 * administradores comparten; los formularios sin cuenta se responden por correo; y los avisos generales
 * llegan a la Bandeja del grupo elegido. El equipo nunca ve los mensajes entre pacientes y médicos.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearMedico, crearPaciente, Entorno, prepararEntorno } from './utilidades';

const EQUIPO = '00000000-0000-4000-8000-000000000000';
let entorno: Entorno;

beforeAll(async () => {
  entorno = await prepararEntorno();
});
afterAll(async () => {
  await entorno?.cerrar();
});

async function sesion(rol: 'admin' | 'medico' | 'negocio', id: string = randomUUID()) {
  const token = randomBytes(32).toString('base64url');
  await entorno.pool.query(
    `insert into usuario (id, rol, nombre, correo, clave_hash) values ($1, $2, $3, $4, 'sin-clave') on conflict (id) do nothing`,
    [id, rol, rol === 'admin' ? 'Ana del equipo' : 'Alguien', `${rol}-${id}@prueba.local`],
  );
  await entorno.pool.query(`insert into sesion (usuario_id, token_hash, expira_en) values ($1, $2, now() + interval '1 day')`, [
    id,
    createHash('sha256').update(token).digest('hex'),
  ]);
  return { id, token };
}

async function llamar(metodo: string, ruta: string, token?: string, cuerpo?: unknown) {
  const r = await fetch(`${entorno.url}${ruta}`, {
    method: metodo,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(cuerpo === undefined ? {} : { 'content-type': 'application/json' }) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  return { estado: r.status, cuerpo: texto ? JSON.parse(texto) : null };
}

const escribir = (token: string, a: string, texto: string) => llamar('POST', `/conversaciones/${a}/mensajes`, token, { id: randomUUID(), texto });

describe('soporte', () => {
  it('el paciente escribe al equipo, cualquier administrador responde y cada lado lo ve como no leído', async () => {
    const paciente = await crearPaciente(entorno.pool);
    const ana = await sesion('admin');
    const luis = await sesion('admin');

    // Antes de escribir, el equipo ya aparece en su Bandeja.
    const lista = (await llamar('GET', '/conversaciones', paciente.token)).cuerpo;
    expect(lista.at(-1)).toMatchObject({ contraparteId: EQUIPO, nombre: 'Equipo de Sanu', tipo: 'soporte', puedeEscribir: true, ultimoMensaje: null });

    expect((await escribir(paciente.token, EQUIPO, 'No me llega el correo de confirmación')).estado).toBe(201);

    const delEquipo = (await llamar('GET', '/conversaciones', ana.token)).cuerpo;
    const suya = delEquipo.find((c: { contraparteId: string }) => c.contraparteId === paciente.id);
    expect(suya).toMatchObject({ nombre: 'Paciente de prueba', noLeidos: 1, ultimoMensaje: { texto: 'No me llega el correo de confirmación', deMi: false } });
    expect(suya.detalle).toContain('Paciente');
    expect((await llamar('GET', '/bandeja/no-leidos', luis.token)).cuerpo.mensajes).toBeGreaterThanOrEqual(1);

    // Luis abre la conversación (queda leída para todo el equipo) y responde.
    const abierta = await llamar('GET', `/conversaciones/${paciente.id}`, luis.token);
    expect(abierta.cuerpo.mensajes.map((m: { deMi: boolean }) => m.deMi)).toEqual([false]);
    expect((await escribir(luis.token, paciente.id, 'Ya lo revisamos: estaba en tu carpeta de spam.')).estado).toBe(201);
    const deAna = (await llamar('GET', `/conversaciones/${paciente.id}`, ana.token)).cuerpo;
    expect(deAna.mensajes.map((m: { deMi: boolean }) => m.deMi)).toEqual([false, true]);

    // El paciente lo ve como mensaje nuevo del equipo.
    expect((await llamar('GET', '/bandeja/no-leidos', paciente.token)).cuerpo.mensajes).toBe(1);
    const suyaVista = await llamar('GET', `/conversaciones/${EQUIPO}`, paciente.token);
    expect(suyaVista.cuerpo.mensajes.map((m: { texto: string; deMi: boolean }) => [m.deMi, m.texto])).toEqual([
      [true, 'No me llega el correo de confirmación'],
      [false, 'Ya lo revisamos: estaba en tu carpeta de spam.'],
    ]);
    expect((await llamar('GET', '/bandeja/no-leidos', paciente.token)).cuerpo.mensajes).toBe(0);

    // Cifrado en la base, como los demás mensajes.
    const { rows } = await entorno.pool.query(`select contenido_cifrado from mensaje_soporte m join conversacion_soporte c on c.id = m.conversacion_id where c.usuario_id = $1`, [paciente.id]);
    expect(rows).toHaveLength(2);
    expect(JSON.stringify(rows)).not.toContain('spam');
  });

  it('el equipo escribe primero a un profesional y los negocios también tienen soporte', async () => {
    const admin = await sesion('admin');
    const medico = await crearMedico(entorno.pool);
    const sesionMedico = await sesion('medico', medico.id);
    expect((await escribir(admin.token, medico.id, 'Hola, nos falta la foto de tu credencial.')).estado).toBe(201);
    const lista = (await llamar('GET', '/conversaciones', sesionMedico.token)).cuerpo;
    expect(lista.find((c: { tipo: string }) => c.tipo === 'soporte')).toMatchObject({ noLeidos: 1, ultimoMensaje: { deMi: false } });

    const negocio = await sesion('negocio');
    const suya = (await llamar('GET', '/conversaciones', negocio.token)).cuerpo;
    expect(suya.map((c: { contraparteId: string }) => c.contraparteId)).toEqual([EQUIPO]);
    expect((await escribir(negocio.token, EQUIPO, '¿Cuándo revisan mi registro?')).estado).toBe(201);
    // Pero un negocio no puede escribirle a un médico.
    expect((await escribir(negocio.token, medico.id, 'Hola')).estado).toBe(403);
  });

  it('el equipo no ve las conversaciones entre pacientes y médicos ni escribe a otro administrador', async () => {
    const admin = await sesion('admin');
    const otro = await sesion('admin');
    const lista = (await llamar('GET', '/conversaciones', admin.token)).cuerpo;
    expect(lista.every((c: { tipo: string }) => c.tipo === 'soporte')).toBe(true);
    expect((await escribir(admin.token, otro.id, 'Hola')).estado).toBe(404);
    expect((await escribir(admin.token, randomUUID(), 'Hola')).estado).toBe(404);
  });

  it('el formulario de ayuda con sesión entra en la conversación; sin cuenta, queda para responder por correo', async () => {
    const paciente = await crearPaciente(entorno.pool);
    const admin = await sesion('admin');
    const conSesion = await fetch(`${entorno.url}/contacto`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${paciente.token}` },
      body: JSON.stringify({ motivo: 'problema', nombre: 'Paciente', correo: 'p@prueba.local', mensaje: 'La app se queda cargando al reservar.' }),
    });
    expect(await conSesion.json()).toEqual({ recibido: true, enBandeja: true });
    const vista = (await llamar('GET', `/conversaciones/${paciente.id}`, admin.token)).cuerpo;
    expect(vista.mensajes.at(-1).texto).toBe('Problema con la app:\nLa app se queda cargando al reservar.');

    const correo = `anonimo-${randomUUID()}@prueba.local`;
    await fetch(`${entorno.url}/contacto`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.9.9.9' },
      body: JSON.stringify({ motivo: 'general', nombre: 'Sin cuenta', correo, mensaje: '¿Atienden en Maracaibo?' }),
    });
    const pendientes = (await llamar('GET', '/admin/contactos', admin.token)).cuerpo;
    const suyo = pendientes.find((c: { correo: string }) => c.correo === correo);
    expect(suyo).toMatchObject({ nombre: 'Sin cuenta', atendidoEn: null });
    expect(pendientes.some((c: { correo: string }) => c.correo === 'p@prueba.local')).toBe(false);
    expect((await llamar('POST', `/admin/contactos/${suyo.id}/atendido`, admin.token)).estado).toBe(204);
    const despues = (await llamar('GET', '/admin/contactos', admin.token)).cuerpo.find((c: { id: string }) => c.id === suyo.id);
    expect(despues.atendidoEn).not.toBeNull();
    expect((await llamar('GET', '/admin/contactos', paciente.token)).estado).toBe(403);
  });

  it('un aviso general llega a cada persona del grupo y la ciudad elegidos, tras confirmar cuántas son', async () => {
    const ciudad = `Zona ${randomUUID().slice(0, 8)}`;
    const admin = await sesion('admin');
    const enZona = await crearPaciente(entorno.pool);
    const fuera = await crearPaciente(entorno.pool);
    await entorno.pool.query(`update paciente set ciudad = $1 where usuario_id = $2`, [ciudad, enZona.id]);
    const medico = await crearMedico(entorno.pool);
    await entorno.pool.query(`update consultorio set ciudad = $1 where id in (select consultorio_id from medico_consultorio where medico_id = $2)`, [ciudad, medico.id]);

    const alcance = (destino: string) => llamar('GET', `/admin/comunicados/alcance?destino=${destino}&ciudad=${encodeURIComponent(ciudad.toUpperCase())}`, admin.token);
    expect((await alcance('pacientes')).cuerpo.personas).toBe(1);
    expect((await alcance('todos')).cuerpo.personas).toBe(2);
    expect((await alcance('todos')).cuerpo.ciudades).toContain(ciudad);

    const datos = { destino: 'todos', ciudad, titulo: 'Nuevo horario de soporte', cuerpo: 'Desde el lunes respondemos de 8 a. m. a 6 p. m.' };
    // Si el alcance cambió desde que lo vio, se le vuelve a preguntar.
    const viejo = await llamar('POST', '/admin/comunicados', admin.token, { ...datos, esperados: 1 });
    expect(viejo.estado).toBe(409);
    expect(viejo.cuerpo.error).toBe('alcance_cambio');

    const enviado = await llamar('POST', '/admin/comunicados', admin.token, { ...datos, esperados: 2 });
    expect(enviado.estado).toBe(201);
    expect(enviado.cuerpo.enviados).toBe(2);

    const avisos = (await llamar('GET', '/avisos', enZona.token)).cuerpo;
    expect(avisos[0]).toMatchObject({ titulo: 'Nuevo horario de soporte', cuerpo: 'Desde el lunes respondemos de 8 a. m. a 6 p. m.', destino: 'equipo' });
    expect((await llamar('GET', '/avisos', fuera.token)).cuerpo.some((a: { titulo: string }) => a.titulo === 'Nuevo horario de soporte')).toBe(false);

    const historial = (await llamar('GET', '/admin/comunicados', admin.token)).cuerpo;
    expect(historial[0]).toMatchObject({ titulo: 'Nuevo horario de soporte', enviados: 2, ciudad, autor: 'Ana del equipo' });
    expect((await llamar('POST', '/admin/comunicados', enZona.token, { ...datos, esperados: 2 })).estado).toBe(403);
  });
});
