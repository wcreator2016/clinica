/** Asistente de la web: modo guiado (sin IA) y mensajes de contacto. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Entorno, prepararEntorno } from './utilidades';

let entorno: Entorno;

beforeAll(async () => {
  delete process.env.ASISTENTE_IA;
  entorno = await prepararEntorno();
});

afterAll(async () => {
  await entorno?.cerrar();
});

const enviar = (cuerpo: unknown) =>
  fetch(`${entorno.url}/contacto`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });

describe('Asistente sin IA configurada', () => {
  it('dice que funciona en modo guiado', async () => {
    const r = await fetch(`${entorno.url}/asistente`);
    expect(await r.json()).toEqual({ ia: false });
  });

  it('rechaza mensajes libres con 503', async () => {
    const r = await fetch(`${entorno.url}/asistente/mensaje`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ conversacion: [{ rol: 'usuario', texto: 'Hola' }] }),
    });
    expect(r.status).toBe(503);
    expect((await r.json()).error).toBe('asistente_sin_ia');
  });
});

describe('Contacto', () => {
  it('guarda un mensaje válido sin cuenta', async () => {
    const r = await enviar({ nombre: 'Ana Pérez', correo: 'Ana@Ejemplo.com', mensaje: 'Quiero registrar mi consultorio.', motivo: 'profesional' });
    expect(r.status).toBe(201);
    const { rows } = await entorno.pool.query('select nombre, correo, motivo, usuario_id from mensaje_contacto');
    expect(rows).toEqual([{ nombre: 'Ana Pérez', correo: 'ana@ejemplo.com', motivo: 'profesional', usuario_id: null }]);
  });

  it('valida los datos', async () => {
    const r = await enviar({ nombre: 'A', correo: 'no-es-correo', mensaje: 'corto' });
    expect(r.status).toBe(400);
  });

  it('no guarda lo que envía un robot (campo trampa)', async () => {
    const antes = (await entorno.pool.query('select count(*)::int as n from mensaje_contacto')).rows[0].n;
    const r = await enviar({ nombre: 'Robot', correo: 'r@spam.com', mensaje: 'Compra seguidores baratos', sitio: 'http://spam' });
    expect(r.status).toBe(201);
    const despues = (await entorno.pool.query('select count(*)::int as n from mensaje_contacto')).rows[0].n;
    expect(despues).toBe(antes);
  });

  it('limita los envíos seguidos', async () => {
    const estados: number[] = [];
    for (let i = 0; i < 6; i++) {
      estados.push((await enviar({ nombre: 'Luis', correo: 'luis@ejemplo.com', mensaje: `Mensaje de prueba número ${i}` })).status);
    }
    expect(estados).toContain(429);
  });
});
