/** «Olvidé mi contraseña»: enlace de un solo uso por correo, sin delatar qué correos existen. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Correo } from '../src/comun/correo';
import { type Entorno, prepararEntorno } from './utilidades';

let e: Entorno;
let correo: Correo;
beforeAll(async () => {
  e = await prepararEntorno();
  correo = e.app.get(Correo);
});
afterAll(async () => {
  await e?.cerrar();
});

async function pedir(metodo: string, ruta: string, cuerpo?: unknown, token?: string) {
  const r = await fetch(`${e.url}${ruta}`, {
    method: metodo,
    headers: { ...(cuerpo ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  return { estado: r.status, cuerpo: r.status === 204 ? null : await r.json() };
}

async function registrar(dir: string) {
  const r = await pedir('POST', '/auth/registro', { nombre: 'Ana Pérez', correo: dir, clave: 'clave-vieja-1' });
  expect(r.estado).toBe(201);
  return r.cuerpo.token as string;
}

/** El token del último correo enviado a `dir`. */
function tokenDe(dir: string): string {
  const m = [...correo.pendientes].reverse().find((x) => x.para === dir);
  if (!m?.boton) throw new Error(`no hay correo para ${dir}`);
  return new URL(m.boton.url).searchParams.get('t')!;
}

describe('recuperar la contraseña', () => {
  it('manda un enlace que sirve una vez, cambia la contraseña y cierra las otras sesiones', async () => {
    const sesionVieja = await registrar('ana.clave@prueba.test');
    expect((await pedir('POST', '/auth/clave/olvido', { correo: 'ANA.clave@prueba.test' })).estado).toBe(202);
    const m = correo.pendientes.at(-1)!;
    expect(m).toMatchObject({ para: 'ana.clave@prueba.test', asunto: 'Cambia tu contraseña de Sanu' });
    expect(m.boton!.url).toMatch(/^http:\/\/localhost:8081\/clave\?t=/);
    const t = tokenDe('ana.clave@prueba.test');

    const revision = await pedir('GET', `/auth/clave/${t}`);
    expect(revision.cuerpo).toEqual({ nombre: 'Ana Pérez', correo: 'ana.clave@prueba.test', motivo: 'recuperar' });

    expect((await pedir('POST', '/auth/clave', { token: t, clave: 'corta' })).estado).toBe(400);
    const fijada = await pedir('POST', '/auth/clave', { token: t, clave: 'clave-nueva-2' });
    expect(fijada.estado).toBe(200);
    expect(fijada.cuerpo.usuario).toMatchObject({ rol: 'paciente', nombre: 'Ana Pérez' });
    expect((await pedir('GET', '/auth/yo', undefined, fijada.cuerpo.token)).estado).toBe(200);
    expect((await pedir('GET', '/auth/yo', undefined, sesionVieja)).estado).toBe(401);

    // La vieja ya no entra; la nueva sí. El enlace no sirve dos veces.
    expect((await pedir('POST', '/auth/sesion', { correo: 'ana.clave@prueba.test', clave: 'clave-vieja-1' })).estado).toBe(401);
    expect((await pedir('POST', '/auth/sesion', { correo: 'ana.clave@prueba.test', clave: 'clave-nueva-2' })).estado).toBe(200);
    expect((await pedir('POST', '/auth/clave', { token: t, clave: 'otra-clave-3' })).cuerpo.error).toBe('enlace_no_valido');
    expect((await pedir('GET', `/auth/clave/${t}`)).estado).toBe(410);
  });

  it('responde igual con un correo que no existe, sin mandar nada', async () => {
    const antes = correo.pendientes.length;
    const r = await pedir('POST', '/auth/clave/olvido', { correo: 'nadie@prueba.test' });
    expect(r).toEqual({ estado: 202, cuerpo: { recibido: true } });
    expect(correo.pendientes.length).toBe(antes);
  });

  it('solo vale el último enlace pedido, y vencido no sirve', async () => {
    await registrar('beto.clave@prueba.test');
    await pedir('POST', '/auth/clave/olvido', { correo: 'beto.clave@prueba.test' });
    const primero = tokenDe('beto.clave@prueba.test');
    await pedir('POST', '/auth/clave/olvido', { correo: 'beto.clave@prueba.test' });
    const segundo = tokenDe('beto.clave@prueba.test');
    expect(segundo).not.toBe(primero);
    expect((await pedir('GET', `/auth/clave/${primero}`)).estado).toBe(410);
    expect((await pedir('GET', `/auth/clave/${segundo}`)).estado).toBe(200);

    await e.pool.query(`update enlace_clave set expira_en = now() - interval '1 minute' where usado_en is null`);
    expect((await pedir('POST', '/auth/clave', { token: segundo, clave: 'clave-nueva-2' })).estado).toBe(410);
    expect((await pedir('GET', '/auth/clave/un-token-inventado-que-no-existe-0000')).estado).toBe(410);
  });

  it('limita cuántos enlaces se piden seguidos', async () => {
    expect((await pedir('POST', '/auth/clave/olvido', { correo: 'beto.clave@prueba.test' })).estado).toBe(202);
    const r = await pedir('POST', '/auth/clave/olvido', { correo: 'beto.clave@prueba.test' });
    expect(r.estado).toBe(429);
    expect(r.cuerpo.error).toBe('demasiados_intentos');
  });
});
