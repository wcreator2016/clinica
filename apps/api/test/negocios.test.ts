/**
 * Registro de negocios (Sanu Clínica, Farma y Lab), contra PostgreSQL real: la ficha nace oculta,
 * el negocio sube su RIF o permiso, el equipo lo aprueba con prueba gratis (o lo rechaza con motivo),
 * y su ficha solo sale en el directorio mientras esté al día con la suscripción.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { normalizarRif } from '../src/registro/negocios';
import { Entorno, fechaCaracas, prepararEntorno } from './utilidades';

let entorno: Entorno;
let tokenAdmin: string;

async function pedir(metodo: string, ruta: string, token: string | null, cuerpo?: unknown) {
  const r = await fetch(`${entorno.url}${ruta}`, {
    method: metodo,
    headers: {
      ...(cuerpo === undefined ? {} : { 'content-type': 'application/json' }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const tipo = r.headers.get('content-type') ?? '';
  return { estado: r.status, cuerpo: tipo.includes('json') ? await r.json() : null };
}

const segmento = (marcador: number, datos: Buffer) => {
  const cabecera = Buffer.alloc(4);
  cabecera.writeUInt16BE(0xff00 | marcador, 0);
  cabecera.writeUInt16BE(datos.length + 2, 2);
  return Buffer.concat([cabecera, datos]);
};
const documentoJpeg = Buffer.concat([
  Buffer.from([0xff, 0xd8]),
  segmento(0xe0, Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'latin1')),
  segmento(0xdb, Buffer.alloc(65, 1)),
  segmento(0xda, Buffer.alloc(10, 2)),
  Buffer.from([0x12, 0x34, 0x56, 0xff, 0xd9]),
]);
const subirDocumento = (token: string) =>
  fetch(`${entorno.url}/negocio/documento`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'image/jpeg' },
    body: documentoJpeg,
  });

const lugar = { direccion: 'Av. Bolívar, local 4', ciudad: 'Maracay', estadoRegion: 'Aragua', lat: 10.25, lng: -67.6 };

async function registrar(tipo: 'clinica' | 'farmacia' | 'laboratorio' | 'imagen', extra: Record<string, unknown> = {}) {
  const nombre = `${tipo === 'clinica' ? 'Clínica' : 'Farmacia'} Prueba ${randomUUID().slice(0, 6)}`;
  const r = await pedir('POST', '/auth/registro-negocio', null, {
    nombre: 'Luis Responsable',
    correo: `negocio-${randomUUID()}@prueba.local`,
    telefono: '0243 555 12 34',
    clave: 'clave-segura-123',
    negocio: { tipo, nombre, rif: 'j123456789', telefono: '0243 555 00 00', horario: tipo === 'clinica' ? undefined : 'Lun a sáb 8:00 a 20:00' },
    ubicacion: tipo === 'clinica' ? undefined : lugar,
    ...extra,
  });
  expect(r.estado).toBe(201);
  expect(r.cuerpo.usuario.rol).toBe('negocio');
  return { id: r.cuerpo.usuario.id as string, token: r.cuerpo.token as string, nombre };
}

const farmaciaVisible = async (nombre: string) =>
  ((await pedir('GET', `/establecimientos?tipo=farmacia&q=${encodeURIComponent(nombre)}`, null)).cuerpo as unknown[]).length > 0;
const clinicaVisible = async (nombre: string) =>
  ((await pedir('GET', `/clinicas?q=${encodeURIComponent(nombre)}`, null)).cuerpo as unknown[]).length > 0;

beforeAll(async () => {
  entorno = await prepararEntorno();
  const { rows } = await entorno.pool.query<{ id: string }>(
    `insert into usuario (rol, nombre, correo, clave_hash) values ('admin', 'Equipo de prueba', $1, 'sin-clave') returning id`,
    [`admin-${randomUUID()}@prueba.local`],
  );
  tokenAdmin = randomBytes(32).toString('base64url');
  await entorno.pool.query(`insert into sesion (usuario_id, token_hash, expira_en) values ($1, $2, now() + interval '1 day')`, [
    rows[0].id,
    createHash('sha256').update(tokenAdmin).digest('hex'),
  ]);
});
afterAll(async () => {
  await entorno?.cerrar();
});

describe('registro de negocios', () => {
  it('normaliza el RIF', () => {
    expect(normalizarRif('j123456789')).toBe('J-12345678-9');
    expect(normalizarRif('J-12.345.678-9')).toBe('J-12345678-9');
    expect(normalizarRif('g 20000000 1')).toBe('G-20000000-1');
  });

  it('valida los datos: RIF completo y, si no es clínica, dónde está', async () => {
    const base = {
      nombre: 'Luis Responsable',
      correo: `negocio-${randomUUID()}@prueba.local`,
      telefono: '0243 555 12 34',
      clave: 'clave-segura-123',
    };
    const sinLugar = await pedir('POST', '/auth/registro-negocio', null, { ...base, negocio: { tipo: 'farmacia', nombre: 'Farmacia X', rif: 'J-12345678-9' } });
    expect(sinLugar.estado).toBe(400);
    const rifMalo = await pedir('POST', '/auth/registro-negocio', null, {
      ...base,
      negocio: { tipo: 'clinica', nombre: 'Clínica X', rif: '1234' },
    });
    expect(rifMalo.estado).toBe(400);
  });

  it('una farmacia: oculta hasta que la aprueban, con prueba gratis, y luego según sus pagos', async () => {
    const f = await registrar('farmacia');
    const cuenta = await pedir('GET', '/negocio/cuenta', f.token);
    expect(cuenta.cuerpo).toMatchObject({ tipo: 'farmacia', estado: 'pendiente', rif: 'J-12345678-9', documento: false, visible: false });
    expect(cuenta.cuerpo.ficha).toMatchObject({ nombre: f.nombre, ciudad: 'Maracay', horario: 'Lun a sáb 8:00 a 20:00' });
    expect(await farmaciaVisible(f.nombre)).toBe(false);

    // En la lista del equipo, pendiente.
    const lista = await pedir('GET', '/admin/negocios?estado=pendiente', tokenAdmin);
    expect((lista.cuerpo.filas as { id: string }[]).some((n) => n.id === f.id)).toBe(true);
    const buscada = await pedir('GET', `/admin/negocios?estado=pendiente&tipo=farmacia&q=${encodeURIComponent(f.nombre.toUpperCase())}`, tokenAdmin);
    expect(buscada.cuerpo).toMatchObject({ total: 1, filas: [{ id: f.id }] });
    const opciones = await pedir('GET', '/admin/negocios/opciones?estado=pendiente', tokenAdmin);
    expect(opciones.cuerpo.tipos).toEqual(expect.arrayContaining([expect.objectContaining({ valor: 'farmacia' })]));

    // Sin documento no se aprueba; con él, sí, y recibe la prueba.
    expect((await pedir('POST', `/admin/negocios/${f.id}/aprobar`, tokenAdmin)).cuerpo.error).toBe('sin_documento');
    expect((await subirDocumento(f.token)).status).toBe(200);
    const doc = await fetch(`${entorno.url}/admin/negocios/${f.id}/documento`, { headers: { authorization: `Bearer ${tokenAdmin}` } });
    expect(doc.headers.get('cache-control')).toBe('private, no-store');
    const aprobada = await pedir('POST', `/admin/negocios/${f.id}/aprobar`, tokenAdmin);
    expect(aprobada.cuerpo).toMatchObject({ estado: 'aprobado', pruebaHasta: fechaCaracas(30) });
    expect(await farmaciaVisible(f.nombre)).toBe(true);
    const slug = (await pedir('GET', '/negocio/cuenta', f.token)).cuerpo.ficha.slug as string;
    expect((await pedir('GET', `/establecimientos/${slug}`, null)).estado).toBe(200);

    // Ya aprobada: no cambia de nombre ni de RIF, pero sí su contacto y horario.
    expect((await pedir('PUT', '/negocio/ficha', f.token, { nombre: 'Otro nombre' })).cuerpo.error).toBe('nombre_revisado');
    expect((await pedir('PUT', '/negocio/rif', f.token, { rif: 'J-87654321-0' })).cuerpo.error).toBe('registro_revisado');
    const cambio = await pedir('PUT', '/negocio/ficha', f.token, { nombre: f.nombre, horario: 'Todos los días 24 horas', whatsapp: '0412 000 00 00' });
    expect(cambio.cuerpo.ficha).toMatchObject({ horario: 'Todos los días 24 horas', whatsapp: '0412 000 00 00' });

    // Se acaba la prueba: se oculta y sale en «por vencer». Un pago la devuelve; anularlo, no.
    await entorno.pool.query(`update negocio set prueba_hasta = current_date - 5 where usuario_id = $1`, [f.id]);
    expect(await farmaciaVisible(f.nombre)).toBe(false);
    const vencen = await pedir('GET', '/admin/negocios?estado=aprobado&suscripcion=vencida&porPagina=100', tokenAdmin);
    expect((vencen.cuerpo.filas as { id: string }[]).some((n) => n.id === f.id)).toBe(true);
    const pago = { monto: 10, moneda: 'USD', metodo: 'zelle', fechaPago: fechaCaracas(0), periodoDesde: fechaCaracas(0), periodoHasta: fechaCaracas(30) };
    const pagado = await pedir('POST', `/admin/negocios/${f.id}/pagos`, tokenAdmin, pago);
    expect(pagado.estado).toBe(201);
    expect(await farmaciaVisible(f.nombre)).toBe(true);
    const { rows: avisos } = await entorno.pool.query<{ cuerpo: string }>(
      `select cuerpo from aviso where usuario_id = $1 and titulo = 'Recibimos tu pago'`,
      [f.id],
    );
    expect(avisos[0].cuerpo).toContain('Sanu Farma');
    expect((await pedir('POST', `/admin/negocios/${f.id}/pagos`, tokenAdmin, { ...pago, periodoDesde: fechaCaracas(10) })).cuerpo.error).toBe(
      'periodo_solapado',
    );
    const anulado = await pedir('POST', `/admin/pagos/${pagado.cuerpo[0].id}/anular`, tokenAdmin, { motivo: 'Pago duplicado' });
    expect(anulado.cuerpo[0]).toMatchObject({ anulado: true });
    expect(await farmaciaVisible(f.nombre)).toBe(false);

    // Suspendida: también la ficha.
    await pedir('POST', `/admin/negocios/${f.id}/pagos`, tokenAdmin, pago);
    await pedir('POST', `/admin/negocios/${f.id}/suspender`, tokenAdmin, { motivo: 'Permiso sanitario vencido' });
    expect(await farmaciaVisible(f.nombre)).toBe(false);
    expect((await pedir('GET', '/negocio/cuenta', f.token)).cuerpo).toMatchObject({ estado: 'suspendido', motivo: 'Permiso sanitario vencido' });
  });

  it('una clínica: necesita sedes para aprobarse; rechazada, vuelve a revisión al corregir', async () => {
    const cl = await registrar('clinica');
    await subirDocumento(cl.token);
    expect((await pedir('POST', `/admin/negocios/${cl.id}/aprobar`, tokenAdmin)).cuerpo.error).toBe('sin_sedes');

    const rechazo = await pedir('POST', `/admin/negocios/${cl.id}/rechazar`, tokenAdmin, { motivo: 'El RIF no coincide con el documento' });
    expect(rechazo.cuerpo.estado).toBe('rechazado');
    expect((await pedir('PUT', '/negocio/rif', cl.token, { rif: 'J-87654321-0' })).cuerpo).toMatchObject({ estado: 'pendiente', rif: 'J-87654321-0', motivo: null });

    const sedes = await pedir('POST', '/negocio/sedes', cl.token, { nombre: 'Sede Centro', ...lugar });
    expect(sedes.estado).toBe(201);
    expect(sedes.cuerpo[0]).toMatchObject({ nombre: 'Sede Centro', ciudad: 'Maracay', medicos: 0 });
    const editada = await pedir('PUT', `/negocio/sedes/${sedes.cuerpo[0].id}`, cl.token, { nombre: 'Sede Principal', ...lugar });
    expect(editada.cuerpo[0].nombre).toBe('Sede Principal');

    expect((await pedir('POST', `/admin/negocios/${cl.id}/aprobar`, tokenAdmin)).cuerpo.estado).toBe('aprobado');
    expect(await clinicaVisible(cl.nombre)).toBe(true);
    const slug = (await pedir('GET', '/negocio/cuenta', cl.token)).cuerpo.ficha.slug as string;
    const ficha = await pedir('GET', `/clinicas/${slug}`, null);
    expect(ficha.cuerpo.sedes[0].nombre).toBe('Sede Principal');
  });

  it('cada uno ve solo lo suyo', async () => {
    const a = await registrar('laboratorio');
    const b = await registrar('clinica');
    const sedeB = await pedir('POST', '/negocio/sedes', b.token, { nombre: 'Sede B', ...lugar });
    expect((await pedir('PUT', `/negocio/sedes/${sedeB.cuerpo[0].id}`, a.token, { nombre: 'Robada', ...lugar })).estado).toBe(404);
    expect((await pedir('POST', '/negocio/sedes', a.token, { nombre: 'Sede', ...lugar })).cuerpo.error).toBe('no_es_clinica');
    expect((await pedir('GET', '/admin/negocios', a.token)).estado).toBe(403);
    const paciente = await pedir('POST', '/auth/registro', null, {
      nombre: 'Paciente Prueba',
      correo: `pac-${randomUUID()}@prueba.local`,
      clave: 'clave-segura-123',
    });
    expect((await pedir('GET', '/negocio/cuenta', paciente.cuerpo.token)).estado).toBe(403);
  });
});
