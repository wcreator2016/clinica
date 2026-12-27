import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TasaBcvServicio } from '../src/directorio/tasa-bcv';
import { crearMedico, crearPaciente, type Entorno, fechaCaracas, prepararEntorno } from './utilidades';

let e: Entorno;

beforeAll(async () => {
  e = await prepararEntorno();
});
afterAll(() => e.cerrar());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const obtener = async (ruta: string, token?: string) => {
  const r = await fetch(`${e.url}${ruta}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  return { estado: r.status, cuerpo: (await r.json()) as any };
};

describe('datos de prueba', () => {
  it('se ven por defecto; con el interruptor en 0 solo los ve quien entra con una cuenta de prueba', async () => {
    const real = await crearMedico(e.pool);
    const prueba = await crearMedico(e.pool);
    // El disparador marca la cuenta por su correo.
    await e.pool.query(`update usuario set correo = 'medico.x@demo.clinic' where id = $1`, [prueba.id]);
    const punto = 'st_makepoint(-66.9, 10.5)::geography';
    await e.pool.query(`insert into clinica (slug, nombre, estado, es_prueba) values ('demo-uno', 'Demo Uno', 'aprobado', true), ('real-uno', 'Real Uno', 'aprobado', false)`);
    await e.pool.query(
      `insert into consultorio (nombre, direccion, ciudad, ubicacion, clinica_id)
         select 'Sede', 'Dir', 'Ciudad ' || slug, ${punto}, id from clinica where slug in ('demo-uno', 'real-uno')`,
    );
    await e.pool.query(
      `insert into establecimiento (tipo, slug, nombre, direccion, ciudad, ubicacion, estado, es_prueba) values
         ('farmacia', 'demo-farmacia', 'Farmacia Demo', 'Dir', 'Ciudad Demo', ${punto}, 'aprobado', true),
         ('farmacia', 'real-farmacia', 'Farmacia Real', 'Dir', 'Ciudad Real', ${punto}, 'aprobado', false)`,
    );
    const anonimo = await crearPaciente(e.pool);
    const revisor = await crearPaciente(e.pool);
    await e.pool.query(`update usuario set correo = 'revisor.x@demo.clinic' where id = $1`, [revisor.id]);

    const ver = async (token?: string) => {
      const [medicos, clinicas, lugares, ciudades, mapa] = await Promise.all(
        ['/medicos', '/clinicas', '/establecimientos', '/ciudades', '/mapa'].map((r) => obtener(r, token)),
      );
      return {
        medicos: medicos.cuerpo.map((m: any) => m.medicoId),
        clinicas: clinicas.cuerpo.map((c: any) => c.slug),
        lugares: lugares.cuerpo.map((l: any) => l.slug),
        ciudades: ciudades.cuerpo,
        mapa: mapa.cuerpo.establecimientos.map((l: any) => l.slug),
      };
    };
    vi.stubEnv('MOSTRAR_DATOS_PRUEBA', '');
    const porDefecto = await ver();
    expect(porDefecto.medicos).toEqual(expect.arrayContaining([real.id, prueba.id]));
    expect(porDefecto.lugares).toEqual(expect.arrayContaining(['demo-farmacia', 'real-farmacia']));

    vi.stubEnv('MOSTRAR_DATOS_PRUEBA', '0');
    for (const token of [undefined, anonimo.token, 'token-que-no-existe']) {
      const v = await ver(token);
      expect(v.medicos).toContain(real.id);
      expect(v.medicos).not.toContain(prueba.id);
      expect(v.clinicas).toEqual(['real-uno']);
      expect(v.lugares).toEqual(['real-farmacia']);
      expect(v.mapa).toEqual(['real-farmacia']);
      expect(v.ciudades).toContain('Ciudad Real');
      expect(v.ciudades).not.toContain('Ciudad Demo');
    }
    for (const ruta of [`/medicos/${prueba.id}`, '/clinicas/demo-uno', '/establecimientos/demo-farmacia']) {
      expect((await obtener(ruta)).estado).toBe(404);
      expect((await obtener(ruta, revisor.token)).estado).toBe(200);
    }
    const todo = await ver(revisor.token);
    expect(todo.medicos).toEqual(expect.arrayContaining([real.id, prueba.id]));
    expect(todo.clinicas).toEqual(['demo-uno', 'real-uno']);
    expect((await obtener('/auth/yo', revisor.token)).cuerpo.esPrueba).toBe(true);
  });
});

describe('tasa BCV', () => {
  const responder = (promedio: unknown, fecha: string) => vi.stubGlobal('fetch', async () => Response.json({ promedio, fechaActualizacion: `${fecha}T00:00:00-04:00` }));

  it('se actualiza sola, respeta la escrita a mano y no enseña una vieja', async () => {
    const servicio = e.app.get(TasaBcvServicio);
    expect(await servicio.vigente()).toBeNull();

    responder(100, fechaCaracas(-3));
    expect(await servicio.actualizar()).toBe(true);
    expect(await servicio.vigente()).toEqual({ valor: 100, fecha: fechaCaracas(-3) });

    // La escrita a mano manda hasta que se publique la de un día posterior.
    await servicio.guardar({ valor: 105, fecha: fechaCaracas(-2) }, null);
    responder(101, fechaCaracas(-2));
    expect(await servicio.actualizar()).toBe(false);
    expect((await servicio.vigente())?.valor).toBe(105);
    responder(106, fechaCaracas(-1));
    expect(await servicio.actualizar()).toBe(true);

    // Un salto imposible o una respuesta rara no llegan a los precios.
    responder(1060, fechaCaracas(0));
    await expect(servicio.actualizar()).rejects.toThrow('salto no creíble');
    responder(null, fechaCaracas(0));
    await expect(servicio.actualizar()).rejects.toThrow();
    expect((await servicio.vigente())?.valor).toBe(106);

    await servicio.guardar({ valor: 90, fecha: fechaCaracas(-11) }, null);
    expect(await servicio.vigente()).toBeNull();
  });
});
