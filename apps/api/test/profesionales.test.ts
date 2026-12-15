/**
 * Registro de profesionales (Sanu Pro), de punta a punta contra PostgreSQL real: la cuenta nace
 * pendiente, sube su documento al almacén privado, prepara sus consultorios, y el equipo de Sanu la
 * aprueba (con prueba gratis), la rechaza con motivo o la suspende.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DIAS_PRUEBA } from '../src/registro/admin.controller';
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
  return { estado: r.status, cuerpo: tipo.includes('json') ? await r.json() : null, tipo };
}

const segmento = (marcador: number, datos: Buffer) => {
  const cabecera = Buffer.alloc(4);
  cabecera.writeUInt16BE(0xff00 | marcador, 0);
  cabecera.writeUInt16BE(datos.length + 2, 2);
  return Buffer.concat([cabecera, datos]);
};

/** JPEG mínimo con EXIF: el documento debe guardarse sin él. */
const documentoJpeg = Buffer.concat([
  Buffer.from([0xff, 0xd8]),
  segmento(0xe0, Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'latin1')),
  segmento(0xe1, Buffer.from('Exif\0\0GPS 10.4806N 66.9036W', 'latin1')),
  segmento(0xdb, Buffer.alloc(65, 1)),
  segmento(0xda, Buffer.alloc(10, 2)),
  Buffer.from([0x12, 0x34, 0x56, 0xff, 0xd9]),
]);

const subirDocumento = (token: string) =>
  fetch(`${entorno.url}/medico/documento`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'image/jpeg' },
    body: documentoJpeg,
  });

const datosRegistro = (extra: Record<string, unknown> = {}) => ({
  nombre: 'Ana Prueba Fisioterapia',
  correo: `pro-${randomUUID()}@prueba.local`,
  telefono: '0414 123 45 67',
  clave: 'clave-segura-123',
  cedula: '12.345.678',
  profesion: 'fisioterapia',
  titulo: 'Fisioterapeuta',
  matricula: 'MPPS 123456',
  ...extra,
});

/** Un profesional recién registrado, con su sesión. */
async function registrar(extra: Record<string, unknown> = {}) {
  const r = await pedir('POST', '/auth/registro-profesional', null, datosRegistro(extra));
  expect(r.estado).toBe(201);
  return { id: r.cuerpo.usuario.id as string, token: r.cuerpo.token as string };
}

const enDirectorio = async (id: string) =>
  ((await pedir('GET', '/medicos?profesion=fisioterapia', null)).cuerpo as { medicoId: string }[]).some((m) => m.medicoId === id);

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
}, 60_000);

afterAll(async () => {
  await entorno?.cerrar();
});

describe('registro de profesionales', () => {
  it('ofrece solo las profesiones abiertas, con sus títulos', async () => {
    const r = await pedir('GET', '/registro/profesiones', null);
    const fisio = (r.cuerpo as { slug: string; titulos: string[] }[]).find((p) => p.slug === 'fisioterapia');
    expect(fisio?.titulos).toEqual(['Fisioterapeuta']);
    const medicina = (r.cuerpo as { slug: string; titulos: string[] }[]).find((p) => p.slug === 'medicina');
    expect(medicina?.titulos).toEqual(['Médico', 'Médica']);
    expect((r.cuerpo as { slug: string }[]).some((p) => p.slug === 'paramedicos')).toBe(false);
  });

  it('crea la cuenta pendiente, con sesión, y no aparece en el directorio', async () => {
    const pro = await registrar();
    const cuenta = await pedir('GET', '/medico/cuenta', pro.token);
    expect(cuenta.cuerpo).toMatchObject({
      estado: 'pendiente',
      titulo: 'Fisioterapeuta',
      profesion: 'Fisioterapia',
      cedula: 'V-12345678',
      matricula: 'MPPS 123456',
      documento: false,
      visible: false,
    });
    expect(await enDirectorio(pro.id)).toBe(false);
  });

  it('rechaza una profesión cerrada, un título que no es suyo y un correo repetido', async () => {
    expect((await pedir('POST', '/auth/registro-profesional', null, datosRegistro({ profesion: 'paramedicos', titulo: 'Paramédico' }))).estado).toBe(422);
    const titulo = await pedir('POST', '/auth/registro-profesional', null, datosRegistro({ titulo: 'Cirujano' }));
    expect(titulo.cuerpo.error).toBe('profesion_no_disponible');
    const datos = datosRegistro();
    expect((await pedir('POST', '/auth/registro-profesional', null, datos)).estado).toBe(201);
    expect((await pedir('POST', '/auth/registro-profesional', null, datos)).cuerpo.error).toBe('correo_en_uso');
    const sinMatricula = await pedir('POST', '/auth/registro-profesional', null, datosRegistro({ matricula: '' }));
    expect(sinMatricula.estado).toBe(400);
  });
});

describe('revisión por el equipo de Sanu', () => {
  it('solo el administrador entra al panel', async () => {
    const pro = await registrar();
    expect((await pedir('GET', '/admin/profesionales', pro.token)).estado).toBe(403);
    expect((await pedir('GET', '/admin/profesionales', null)).estado).toBe(401);
  });

  it('sin documento no se aprueba; el documento es privado y va sin metadatos', async () => {
    const pro = await registrar();
    const sin = await pedir('POST', `/admin/profesionales/${pro.id}/aprobar`, tokenAdmin);
    expect(sin.cuerpo.error).toBe('sin_documento');

    expect((await subirDocumento(pro.token)).status).toBe(200);
    const { rows } = await entorno.pool.query<{ documento: string }>(`select documento from medico where usuario_id = $1`, [pro.id]);
    // La ruta pública de fotos no lo sirve…
    expect((await fetch(`${entorno.url}/archivos/${rows[0].documento}`)).status).toBe(404);
    // …ni el propio profesional puede pedirlo por el panel.
    expect((await fetch(`${entorno.url}/admin/profesionales/${pro.id}/documento`, { headers: { authorization: `Bearer ${pro.token}` } })).status).toBe(403);
    // El administrador sí, sin EXIF y sin caché.
    const doc = await fetch(`${entorno.url}/admin/profesionales/${pro.id}/documento`, { headers: { authorization: `Bearer ${tokenAdmin}` } });
    expect(doc.status).toBe(200);
    expect(doc.headers.get('cache-control')).toContain('no-store');
    expect(Buffer.from(await doc.arrayBuffer()).includes(Buffer.from('Exif'))).toBe(false);

    const lista = await pedir('GET', '/admin/profesionales?estado=pendiente', tokenAdmin);
    const fila = (lista.cuerpo.filas as { id: string; documento: boolean }[]).find((p) => p.id === pro.id);
    expect(fila?.documento).toBe(true);
    expect(lista.cuerpo.totales.pendiente).toBeGreaterThan(0);
  });

  it('rechazar pide motivo, avisa al profesional y corregir lo devuelve a revisión', async () => {
    const pro = await registrar();
    await subirDocumento(pro.token);
    expect((await pedir('POST', `/admin/profesionales/${pro.id}/rechazar`, tokenAdmin, { motivo: '' })).estado).toBe(400);
    const r = await pedir('POST', `/admin/profesionales/${pro.id}/rechazar`, tokenAdmin, { motivo: 'La foto del carnet no se lee' });
    expect(r.cuerpo.estado).toBe('rechazado');

    const cuenta = await pedir('GET', '/medico/cuenta', pro.token);
    expect(cuenta.cuerpo).toMatchObject({ estado: 'rechazado', motivo: 'La foto del carnet no se lee' });
    const { rows } = await entorno.pool.query<{ cuerpo: string }>(`select cuerpo from aviso where usuario_id = $1 and tipo = 'cuenta_medico'`, [pro.id]);
    expect(rows[0].cuerpo).toBe('No pudimos aprobar tu registro: La foto del carnet no se lee. Corrígelo desde tu perfil y lo revisaremos de nuevo.');

    // Un rechazado no se puede suspender ni volver a rechazar.
    expect((await pedir('POST', `/admin/profesionales/${pro.id}/suspender`, tokenAdmin, { motivo: 'Prueba de estado' })).cuerpo.error).toBe('estado_no_valido');

    const corregido = await pedir('PUT', '/medico/verificacion', pro.token, { cedula: 'V-12345678', matricula: 'MPPS 654321' });
    expect(corregido.cuerpo).toMatchObject({ estado: 'pendiente', motivo: null, matricula: 'MPPS 654321' });
  });

  it('aprobar da la prueba gratis: aparece en el directorio y se puede reservar; suspender lo oculta', async () => {
    const pro = await registrar();
    await subirDocumento(pro.token);

    // Prepara su consultorio y su horario mientras espera.
    const creado = await pedir('POST', '/medico/consultorios', pro.token, {
      nombre: 'Centro de rehabilitación de prueba',
      direccion: 'Av. de prueba, local 3',
      ciudad: 'Caracas',
      lat: 10.4806,
      lng: -66.9036,
      precioUsd: 25,
    });
    expect(creado.estado).toBe(201);
    const mc = creado.cuerpo[0].medicoConsultorioId as string;
    for (let dia = 0; dia < 7; dia++) {
      await entorno.pool.query(
        `insert into horario (medico_consultorio_id, dia_semana, inicio, fin, duracion_minutos, tipo) values ($1, $2, '08:00', '12:00', 60, 'automatica')`,
        [mc, dia],
      );
    }
    const disponibilidad = () => pedir('GET', `/consultorios-medico/${mc}/disponibilidad?desde=${fechaCaracas(2)}&dias=1`, null);
    expect(((await disponibilidad()).cuerpo as unknown[]).length).toBe(0);

    const aprobado = await pedir('POST', `/admin/profesionales/${pro.id}/aprobar`, tokenAdmin);
    expect(aprobado.cuerpo.estado).toBe('aprobado');
    const cuenta = await pedir('GET', '/medico/cuenta', pro.token);
    expect(cuenta.cuerpo.visible).toBe(true);
    const { rows } = await entorno.pool.query<{ dias: number }>(
      `select prueba_hasta - (now() at time zone 'America/Caracas')::date as dias from medico where usuario_id = $1`,
      [pro.id],
    );
    expect(rows[0].dias).toBe(DIAS_PRUEBA);
    expect(await enDirectorio(pro.id)).toBe(true);
    expect(((await disponibilidad()).cuerpo as unknown[]).length).toBe(4);

    // Ya aprobado, no puede cambiar su documento.
    expect((await subirDocumento(pro.token)).status).toBe(409);

    await pedir('POST', `/admin/profesionales/${pro.id}/suspender`, tokenAdmin, { motivo: 'Denuncia en revisión' });
    expect(await enDirectorio(pro.id)).toBe(false);
    expect(((await disponibilidad()).cuerpo as unknown[]).length).toBe(0);

    // Volver a aprobarlo no le da otra prueba.
    await entorno.pool.query(`update medico set prueba_hasta = prueba_hasta - 10 where usuario_id = $1`, [pro.id]);
    await pedir('POST', `/admin/profesionales/${pro.id}/aprobar`, tokenAdmin);
    const otra = await entorno.pool.query<{ dias: number }>(
      `select prueba_hasta - (now() at time zone 'America/Caracas')::date as dias from medico where usuario_id = $1`,
      [pro.id],
    );
    expect(otra.rows[0].dias).toBe(DIAS_PRUEBA - 10);
  });
});

describe('consultorios del profesional', () => {
  it('los crea y cambia; uno compartido solo cambia en lo suyo', async () => {
    const pro = await registrar();
    const lugar = { nombre: 'Consultorio propio', direccion: 'Calle 1, piso 2', ciudad: 'Valencia', lat: 10.16, lng: -68.0, precioUsd: null };
    const creado = await pedir('POST', '/medico/consultorios', pro.token, lugar);
    const mc = creado.cuerpo[0].medicoConsultorioId as string;
    expect(creado.cuerpo[0]).toMatchObject({ nombre: 'Consultorio propio', compartido: false, activo: true, precioUsd: null });

    const cambiado = await pedir('PUT', `/medico/consultorios/${mc}`, pro.token, { ...lugar, nombre: 'Consultorio nuevo', precioUsd: 30, activo: false });
    expect(cambiado.cuerpo[0]).toMatchObject({ nombre: 'Consultorio nuevo', precioUsd: 30, activo: false });

    // Otro profesional se une al mismo lugar: ya no se puede mover ni renombrar desde aquí.
    const otro = await registrar();
    await entorno.pool.query(
      `insert into medico_consultorio (medico_id, consultorio_id) select $1, consultorio_id from medico_consultorio where id = $2`,
      [otro.id, mc],
    );
    const compartido = await pedir('PUT', `/medico/consultorios/${mc}`, pro.token, { ...lugar, nombre: 'Otro nombre', precioUsd: 35, activo: true });
    expect(compartido.cuerpo[0]).toMatchObject({ nombre: 'Consultorio nuevo', precioUsd: 35, activo: true, compartido: true });

    // El de otro profesional no se toca.
    expect((await pedir('PUT', `/medico/consultorios/${mc}`, otro.token, { ...lugar, activo: true })).estado).toBe(404);
    // Fuera de Venezuela no.
    expect((await pedir('POST', '/medico/consultorios', pro.token, { ...lugar, lat: 40.4, lng: -3.7 })).estado).toBe(400);
  });
});

describe('pagos de la suscripción', () => {
  const visible = async (token: string) => (await pedir('GET', '/medico/cuenta', token)).cuerpo.visible as boolean;

  it('registra pagos sin solapes, los anula con motivo y avisa al profesional', async () => {
    const pro = await registrar();
    await subirDocumento(pro.token);
    await pedir('POST', `/admin/profesionales/${pro.id}/aprobar`, tokenAdmin);
    // Se acaba la prueba: deja de aparecer.
    await entorno.pool.query(`update medico set prueba_hasta = current_date - 40 where usuario_id = $1`, [pro.id]);
    expect(await visible(pro.token)).toBe(false);

    // Sale entre las suscripciones vencidas.
    const vencen = await pedir('GET', '/admin/profesionales?estado=aprobado&suscripcion=vencida&porPagina=100', tokenAdmin);
    expect((vencen.cuerpo.filas as { id: string }[]).some((p) => p.id === pro.id)).toBe(true);

    const pago = {
      monto: 15,
      moneda: 'USD',
      metodo: 'pago_movil',
      referencia: '0102-123456',
      fechaPago: fechaCaracas(0),
      periodoDesde: fechaCaracas(0),
      periodoHasta: fechaCaracas(30),
    };
    const r = await pedir('POST', `/admin/profesionales/${pro.id}/pagos`, tokenAdmin, pago);
    expect(r.estado).toBe(201);
    expect(r.cuerpo[0]).toMatchObject({ monto: 15, moneda: 'USD', metodo: 'pago_movil', anulado: false, registradoPor: 'Equipo de prueba' });
    expect(await visible(pro.token)).toBe(true);
    const cuenta = await pedir('GET', '/medico/cuenta', pro.token);
    expect(cuenta.cuerpo.pagadoHasta).toBe(fechaCaracas(30));
    const { rows } = await entorno.pool.query<{ titulo: string }>(`select titulo from aviso where usuario_id = $1 and tipo = 'suscripcion'`, [pro.id]);
    expect(rows[0].titulo).toBe('Recibimos tu pago');

    // Ya está pagada, y no vence en los próximos días.
    const buscar = async (situacion: string) =>
      ((await pedir('GET', `/admin/profesionales?estado=aprobado&suscripcion=${situacion}&porPagina=100`, tokenAdmin)).cuerpo.filas as { id: string }[]).some(
        (p) => p.id === pro.id,
      );
    expect(await buscar('vencida')).toBe(false);
    expect(await buscar('vence_pronto')).toBe(false);
    expect(await buscar('pagada')).toBe(true);

    // Un período que se cruza no entra; uno pegado, sí.
    const cruzado = await pedir('POST', `/admin/profesionales/${pro.id}/pagos`, tokenAdmin, { ...pago, periodoDesde: fechaCaracas(20), periodoHasta: fechaCaracas(50) });
    expect(cruzado.cuerpo.error).toBe('periodo_solapado');
    const alReves = await pedir('POST', `/admin/profesionales/${pro.id}/pagos`, tokenAdmin, { ...pago, periodoDesde: fechaCaracas(40), periodoHasta: fechaCaracas(35) });
    expect(alReves.estado).toBe(400);

    // Anular pide motivo, lo deja registrado y vuelve a ocultarlo.
    const id = r.cuerpo[0].id as string;
    expect((await pedir('POST', `/admin/pagos/${id}/anular`, tokenAdmin, { motivo: '' })).estado).toBe(400);
    const anulado = await pedir('POST', `/admin/pagos/${id}/anular`, tokenAdmin, { motivo: 'Referencia duplicada' });
    expect(anulado.cuerpo[0]).toMatchObject({ anulado: true, motivoAnulacion: 'Referencia duplicada' });
    expect((await pedir('POST', `/admin/pagos/${id}/anular`, tokenAdmin, { motivo: 'Otra vez anulado' })).estado).toBe(404);
    expect(await visible(pro.token)).toBe(false);
    // Anulado, su período queda libre para el pago correcto.
    expect((await pedir('POST', `/admin/profesionales/${pro.id}/pagos`, tokenAdmin, pago)).estado).toBe(201);

    // Solo el administrador.
    expect((await pedir('GET', `/admin/profesionales/${pro.id}/pagos`, pro.token)).estado).toBe(403);
  });
});

describe('lista del equipo', () => {
  it('busca sin tildes y por cédula con o sin puntos, filtra y pagina', async () => {
    const marca = randomUUID().slice(0, 8);
    const cedula = String(10_000_000 + Math.floor(Math.random() * 80_000_000));
    const conPuntos = cedula.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const pro = await registrar({ nombre: `Ángela Búsqueda ${marca}`, cedula });
    const otros = await Promise.all([1, 2].map(() => registrar({ nombre: `Otro Búsqueda ${marca}` })));
    await subirDocumento(otros[0].token);

    const lista = async (consulta: string) => {
      const r = await pedir('GET', `/admin/profesionales?estado=pendiente&${consulta}`, tokenAdmin);
      expect(r.estado).toBe(200);
      return r.cuerpo as { filas: { id: string; nombre: string; _texto?: string }[]; total: number; pagina: number };
    };
    const ids = (l: { filas: { id: string }[] }) => l.filas.map((f) => f.id);

    // Por nombre, sin tildes ni mayúsculas y en cualquier orden.
    const porNombre = await lista(`q=${encodeURIComponent(`busqueda ANGELA ${marca}`)}`);
    expect(ids(porNombre)).toEqual([pro.id]);
    expect(porNombre.filas[0]._texto).toBeUndefined();
    // Por cédula, escrita con letra y puntos.
    expect(ids(await lista(`q=${encodeURIComponent(`V-${conPuntos}`)}`))).toContain(pro.id);
    // Filtros: documento y profesión.
    const todos = await lista(`q=${marca}`);
    expect(todos.total).toBe(3);
    expect(ids(await lista(`q=${marca}&documento=si`))).toEqual([otros[0].id]);
    expect((await lista(`q=${marca}&documento=no`)).total).toBe(2);
    expect((await lista(`q=${marca}&profesion=psicologia`)).total).toBe(0);
    // Páginas: el total no cambia y no se repiten filas.
    const primera = await lista(`q=${marca}&porPagina=10&orden=nombre`);
    expect(primera.filas.map((f) => f.nombre)).toEqual([...primera.filas.map((f) => f.nombre)].sort((a, b) => a.localeCompare(b)));
    const segunda = await lista(`q=${marca}&porPagina=10&pagina=2`);
    expect(segunda).toMatchObject({ total: 3, pagina: 2, filas: [] });

    // Opciones de filtro con sus cuentas.
    const opciones = await pedir('GET', '/admin/profesionales/opciones?estado=pendiente', tokenAdmin);
    expect(opciones.cuerpo.profesiones).toEqual(expect.arrayContaining([expect.objectContaining({ valor: 'fisioterapia' })]));

    // Solo el equipo.
    expect((await pedir('GET', '/admin/profesionales', pro.token)).estado).toBe(403);
  });
});
