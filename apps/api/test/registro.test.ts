/** Registro con correo: la cédula se acepta como la escribe la gente y los errores dicen qué campo falla. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { normalizarCedula } from '../src/auth/auth.service';
import { type Entorno, prepararEntorno } from './utilidades';

let e: Entorno;
beforeAll(async () => {
  e = await prepararEntorno();
});
afterAll(async () => {
  await e?.cerrar();
});

const registrar = (cuerpo: Record<string, unknown>) =>
  fetch(`${e.url}/auth/registro`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ nombre: 'Persona de prueba', clave: 'clave-segura-1', ...cuerpo }),
  });

describe('Cédula al registrarse', () => {
  it('normaliza los formatos habituales', () => {
    expect(normalizarCedula('12345678')).toBe('V-12345678');
    expect(normalizarCedula('12.345.678')).toBe('V-12345678');
    expect(normalizarCedula('v12345678')).toBe('V-12345678');
    expect(normalizarCedula('E-1234567')).toBe('E-1234567');
    expect(normalizarCedula('e 1.234.567')).toBe('E-1234567');
  });

  it('acepta la cédula solo con números y la guarda con la letra', async () => {
    const r = await registrar({ correo: 'cedula-sin-letra@prueba.clinic', cedula: '12.345.678', telefono: '04140000000' });
    expect(r.status).toBe(201);
    const { rows } = await e.pool.query(
      `select p.cedula from paciente p join usuario u on u.id = p.usuario_id where u.correo = 'cedula-sin-letra@prueba.clinic'`,
    );
    expect(rows[0].cedula).toBe('V-12345678');
  });

  it('explica qué campo falla', async () => {
    const r = await registrar({ correo: 'cedula-mala@prueba.clinic', cedula: '12' });
    expect(r.status).toBe(400);
    const cuerpo = await r.json();
    expect(cuerpo.detalle).toEqual([{ campo: 'cedula', problema: 'Escribe la cédula con 5 a 9 números, por ejemplo V-12345678.' }]);
  });
});
