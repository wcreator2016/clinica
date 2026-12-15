/**
 * Operación observable (docs/piloto.md, O1 a O3): identificador por petición, registros sin datos de
 * la persona y una salud que avisa de reservas fallidas, errores y la tarea de vencimientos detenida.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { anotarError, pulso, registrarPasadaTarea, reiniciarPulso, UMBRAL_ERRORES } from '../src/comun/observabilidad';
import { crearPaciente, Entorno, prepararEntorno } from './utilidades';

let entorno: Entorno;

beforeAll(async () => {
  entorno = await prepararEntorno();
});
afterAll(async () => {
  await entorno?.cerrar();
});
afterEach(() => {
  reiniciarPulso();
  vi.restoreAllMocks();
  delete process.env.REGISTRO_PETICIONES;
});

describe('identificador por petición', () => {
  it('lo genera, respeta uno válido del cliente y descarta uno raro', async () => {
    const nuevo = await fetch(`${entorno.url}/salud`);
    expect(nuevo.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);
    const propio = await fetch(`${entorno.url}/salud`, { headers: { 'x-request-id': 'app-1234abcd' } });
    expect(propio.headers.get('x-request-id')).toBe('app-1234abcd');
    const raro = await fetch(`${entorno.url}/salud`, { headers: { 'x-request-id': 'hola mundo <script>' } });
    expect(raro.headers.get('x-request-id')).not.toContain('script');
  });

  it('registra una línea por petición con la ruta como patrón, sin consulta ni cuerpo', async () => {
    process.env.REGISTRO_PETICIONES = '1';
    const lineas: string[] = [];
    const original = process.stdout.write.bind(process.stdout);
    vi.spyOn(process.stdout, 'write').mockImplementation(((t: string | Uint8Array, ...resto: unknown[]) => {
      if (typeof t === 'string' && t.startsWith('{"t":')) lineas.push(t);
      else return (original as (...a: unknown[]) => boolean)(t, ...resto);
      return true;
    }) as typeof process.stdout.write);

    const paciente = await crearPaciente(entorno.pool);
    await fetch(`${entorno.url}/medicos?q=dolor%20de%20cabeza%20fuerte`, { headers: { 'x-request-id': 'qa-ruta-0001' } });
    await fetch(`${entorno.url}/citas/mias`, { headers: { authorization: `Bearer ${paciente.token}`, 'x-request-id': 'qa-ruta-0002' } });

    const busqueda = lineas.map((l) => JSON.parse(l)).find((l) => l.id === 'qa-ruta-0001');
    expect(busqueda).toMatchObject({ metodo: 'GET', ruta: '/medicos', estado: 200 });
    expect(JSON.stringify(lineas)).not.toContain('dolor');
    const mias = lineas.map((l) => JSON.parse(l)).find((l) => l.id === 'qa-ruta-0002');
    expect(mias).toMatchObject({ ruta: '/citas/mias', usuario: paciente.id, rol: 'paciente' });
    expect(Object.keys(mias).sort()).toEqual(['estado', 'id', 'metodo', 'ms', 'nivel', 'rol', 'ruta', 't', 'usuario']);
  });
});

describe('salud', () => {
  it('responde 200 con todo en orden', async () => {
    const r = await fetch(`${entorno.url}/salud`);
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ estado: 'ok', problemas: [], errores15min: 0 });
  });

  it('una reserva fallida la pone en 503, sin datos de nadie', async () => {
    anotarError('POST /citas');
    const r = await fetch(`${entorno.url}/salud`);
    expect(r.status).toBe(503);
    expect(await r.json()).toMatchObject({ estado: 'degradado', problemas: ['reservas_fallidas'], rutasConErrores: ['POST /citas'] });
  });

  it('pocos errores en otras rutas no alarman; muchos sí; y caducan a los 15 minutos', () => {
    for (let i = 0; i < UMBRAL_ERRORES; i++) anotarError('GET /medicos');
    expect(pulso(false).estado).toBe('ok');
    anotarError('GET /medicos');
    expect(pulso(false).problemas).toEqual(['errores_5xx']);
    reiniciarPulso();
    anotarError('POST /citas', Date.now() - 16 * 60_000);
    expect(pulso(false).estado).toBe('ok');
  });

  it('avisa si la tarea de vencimientos falla o no ha pasado', () => {
    registrarPasadaTarea(true);
    expect(pulso(true)).toMatchObject({ estado: 'ok', tareaVencimientos: { detenida: false } });
    registrarPasadaTarea(false);
    expect(pulso(true).problemas).toEqual(['tarea_vencimientos']);
    registrarPasadaTarea(true);
    expect(pulso(true).estado).toBe('ok');
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 6 * 60_000);
    expect(pulso(true).problemas).toEqual(['tarea_vencimientos']);
  });
});
