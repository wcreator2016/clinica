import { describe, expect, it } from 'vitest';
import { primeraFalta } from './validar';

const bien = { nombre: 'Ana Pérez', correo: 'ana@correo.com', telefono: '0414 123 45 67', clave: 'ejemplo-1234' };

describe('primeraFalta', () => {
  it('avisa en el orden de la pantalla', () => {
    expect(primeraFalta({ nombre: '', correo: '', telefono: '', clave: '' }, true)?.campo).toBe('nombre');
    expect(primeraFalta({ ...bien, correo: 'ana@', telefono: '' }, true)?.campo).toBe('correo');
    expect(primeraFalta({ ...bien, telefono: '', clave: '' }, true)?.campo).toBe('telefono');
    expect(primeraFalta({ ...bien, clave: 'corta' }, true)?.campo).toBe('clave');
    expect(primeraFalta(bien, true)).toBeNull();
  });
  it('al entrar solo pide correo y contraseña, sin mirar su largo', () => {
    expect(primeraFalta({ correo: '', clave: '' }, false)?.campo).toBe('correo');
    expect(primeraFalta({ correo: 'ana@correo.com', clave: 'x' }, false)).toBeNull();
  });
});
