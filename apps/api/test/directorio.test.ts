import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearMedico, crearPaciente, type Entorno, fechaCaracas, horaCaracas, prepararEntorno, reservar } from './utilidades';

let e: Entorno;

beforeAll(async () => {
  e = await prepararEntorno();
});

afterAll(async () => {
  await e?.cerrar();
});

const obtener = async (ruta: string, token?: string) => {
  const r = await fetch(`${e.url}${ruta}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  return { estado: r.status, cuerpo: r.status === 204 ? null : await r.json() };
};

describe('Directorio público', () => {
  it('agrupa por médico, muestra la próxima hora y no expone datos de pacientes', async () => {
    const medico = await crearMedico(e.pool, 'Médico Directorio');
    await e.pool.query(`update medico_consultorio set precio_consulta_usd = 40 where id = $1`, [medico.consultorioA]);
    const paciente = await crearPaciente(e.pool);
    const r = await reservar(e.url, paciente, {
      medicoConsultorioId: medico.consultorioA,
      inicio: horaCaracas(2, '09:00'),
      motivoConsulta: 'Motivo privado de prueba',
    });
    expect(r.estado).toBe(201);

    const lista = await obtener('/medicos');
    expect(lista.estado).toBe(200);
    const tarjetas = lista.cuerpo.filter((t: any) => t.medicoId === medico.id);
    expect(tarjetas).toHaveLength(1);
    expect(tarjetas[0].consultorios).toBe(2);
    expect(tarjetas[0].proximaHora?.inicio).toBeTruthy();

    const perfil = await obtener(`/medicos/${medico.id}`);
    expect(perfil.estado).toBe(200);
    expect(perfil.cuerpo.consultorios).toHaveLength(2);
    const a = perfil.cuerpo.consultorios.find((c: any) => c.medicoConsultorioId === medico.consultorioA);
    expect(a.precioUsd).toBe(40);

    // Nada de lo público contiene datos de la cita ni del paciente.
    const texto = JSON.stringify([lista.cuerpo, perfil.cuerpo, (await obtener('/mapa')).cuerpo]);
    expect(texto).not.toContain('Motivo privado de prueba');
    expect(texto).not.toContain(paciente.id);
    expect(texto).not.toContain('Paciente de prueba');
  });

  it('no muestra médicos sin suscripción vigente', async () => {
    const medico = await crearMedico(e.pool, 'Médico Sin Pago');
    await e.pool.query(`update pago set anulado_en = now(), anulado_por = medico_id, motivo_anulacion = 'prueba' where medico_id = $1`, [medico.id]);
    const lista = await obtener('/medicos');
    expect(lista.cuerpo.some((t: any) => t.medicoId === medico.id)).toBe(false);
    expect((await obtener(`/medicos/${medico.id}`)).estado).toBe(404);
  });

  it('lista clínicas aprobadas con sus sedes y médicos', async () => {
    const medico = await crearMedico(e.pool, 'Médico de Clínica');
    const { rows } = await e.pool.query<{ id: string }>(
      `insert into clinica (slug, nombre, estado) values ('clinica-prueba', 'Clínica Prueba', 'aprobado') returning id`,
    );
    await e.pool.query(`insert into clinica (slug, nombre) values ('clinica-pendiente', 'Clínica Pendiente')`);
    await e.pool.query(
      `update consultorio set clinica_id = $1, ciudad = 'Maturín'
        where id = (select consultorio_id from medico_consultorio where id = $2)`,
      [rows[0].id, medico.consultorioA],
    );
    const clinicas = await obtener('/clinicas');
    expect(clinicas.cuerpo.map((c: any) => c.slug)).toEqual(['clinica-prueba']);
    expect(clinicas.cuerpo[0].medicos).toBe(1);
    const perfil = await obtener('/clinicas/clinica-prueba');
    expect(perfil.cuerpo.sedes).toHaveLength(1);
    expect(perfil.cuerpo.medicos.map((m: any) => m.medicoId)).toEqual([medico.id]);
    expect(perfil.cuerpo.id).toBeUndefined();
    expect((await obtener('/clinicas/clinica-pendiente')).estado).toBe(404);
    expect((await obtener('/ciudades')).cuerpo).toContain('Maturín');
  });

  it('filtra farmacias y laboratorios aprobados', async () => {
    await e.pool.query(
      `insert into establecimiento (tipo, slug, nombre, direccion, ubicacion, estado) values
         ('farmacia', 'farmacia-prueba', 'Farmacia Prueba', 'Dir', st_makepoint(-66.9, 10.5)::geography, 'aprobado'),
         ('laboratorio', 'lab-prueba', 'Laboratorio Prueba', 'Dir', st_makepoint(-66.9, 10.5)::geography, 'aprobado'),
         ('farmacia', 'farmacia-pendiente', 'Farmacia Pendiente', 'Dir', st_makepoint(-66.9, 10.5)::geography, 'pendiente')`,
    );
    const farmacias = await obtener('/establecimientos?tipo=farmacia');
    expect(farmacias.cuerpo.map((f: any) => f.slug)).toEqual(['farmacia-prueba']);
    expect((await obtener('/establecimientos/lab-prueba')).cuerpo.tipo).toBe('laboratorio');
    expect((await obtener('/establecimientos/farmacia-pendiente')).estado).toBe(404);
  });

  it('diagnóstico reúne laboratorios y centros de imagen', async () => {
    await e.pool.query(
      `insert into establecimiento (tipo, slug, nombre, direccion, ubicacion, estado) values
         ('imagen', 'imagen-prueba', 'Centro de Imagen Prueba', 'Dir', st_makepoint(-66.9, 10.5)::geography, 'aprobado')`,
    );
    const slugs = async (tipo: string) => (await obtener(`/establecimientos?tipo=${tipo}`)).cuerpo.map((f: any) => f.slug);
    expect(await slugs('imagen')).toEqual(['imagen-prueba']);
    expect(await slugs('diagnostico')).toEqual(expect.arrayContaining(['imagen-prueba', 'lab-prueba']));
    expect(await slugs('diagnostico')).not.toContain('farmacia-prueba');
    // Los técnicos radiólogos ya se pueden buscar.
    const profesiones = (await obtener('/profesiones')).cuerpo.map((p: any) => p.slug);
    expect(profesiones).toContain('radiologia');
  });

  it('solo el administrador fija la tasa BCV', async () => {
    expect((await obtener('/tasa-bcv')).cuerpo).toBeNull();
    const hoy = fechaCaracas(0);
    const paciente = await crearPaciente(e.pool);
    const poner = (token: string) =>
      fetch(`${e.url}/admin/tasa-bcv`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ valor: 100.5, fecha: hoy }),
      });
    expect((await poner(paciente.token)).status).toBe(403);

    const adminId = randomUUID();
    const token = randomBytes(32).toString('base64url');
    await e.pool.query(`insert into usuario (id, rol, nombre, correo, clave_hash) values ($1, 'admin', 'Admin', $2, 'x')`, [
      adminId,
      `admin-${adminId}@prueba.local`,
    ]);
    await e.pool.query(`insert into sesion (usuario_id, token_hash, expira_en) values ($1, $2, now() + interval '1 day')`, [
      adminId,
      createHash('sha256').update(token).digest('hex'),
    ]);
    expect((await poner(token)).status).toBe(200);
    expect((await obtener('/tasa-bcv')).cuerpo).toEqual({ valor: 100.5, fecha: hoy });
  });
});

describe('direcciones que no existen', () => {
  it('responden en español, sin mensajes técnicos', async () => {
    const perfil = await obtener('/medicos/999999999');
    expect(perfil).toEqual({ estado: 404, cuerpo: { error: 'no_encontrado', mensaje: 'No encontramos este perfil.' } });
    const ruta = await obtener('/no-existe');
    expect(ruta.estado).toBe(404);
    expect(ruta.cuerpo.mensaje).toBe('No encontramos lo que buscas.');
  });
});

describe('GET /inventario', () => {
  it('dice qué filtros tienen resultados', async () => {
    await e.pool.query(`delete from establecimiento where tipo = 'imagen'`);
    await e.pool.query(`update consultorio set modalidad = 'consultorio', radio_km = null where modalidad = 'domicilio'`);
    expect((await obtener('/inventario')).cuerpo).toEqual({ domicilio: false, rayosDomicilio: false, imagen: false });
    await e.pool.query(
      `insert into establecimiento (tipo, slug, nombre, direccion, ciudad, ubicacion, estado)
       values ('imagen', 'rayos-inventario', 'Rayos', 'Dir', 'Caracas', st_makepoint(-66.9, 10.5)::geography, 'aprobado')`,
    );
    const medico = await crearMedico(e.pool, 'Médico a domicilio');
    await e.pool.query(
      `update consultorio set modalidad = 'domicilio', radio_km = 10 where id = (select consultorio_id from medico_consultorio where id = $1)`,
      [medico.consultorioA],
    );
    expect((await obtener('/inventario')).cuerpo).toEqual({ domicilio: true, rayosDomicilio: false, imagen: true });
  });
});

describe('CORS para la web', () => {
  it('permite cerrar sesión (DELETE) y fijar la tasa (PUT) desde otro origen', async () => {
    for (const metodo of ['DELETE', 'PUT']) {
      const r = await fetch(`${e.url}/auth/sesion`, {
        method: 'OPTIONS',
        headers: {
          origin: 'http://localhost:8081',
          'access-control-request-method': metodo,
          'access-control-request-headers': 'authorization',
        },
      });
      expect(r.status).toBeLessThan(300);
      expect(r.headers.get('access-control-allow-methods') ?? '').toContain(metodo);
    }
  });
});
