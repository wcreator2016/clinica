import { describe, expect, it } from 'vitest';
import { ciudadCercana, nombreDeCiudad } from './ciudades';

describe('nombreDeCiudad', () => {
  it('pone mayúsculas a lo escrito a mano', () => {
    expect(nombreDeCiudad(' casanay ')).toBe('Casanay');
    expect(nombreDeCiudad('LA GUAIRA')).toBe('La Guaira');
    expect(nombreDeCiudad('san juan de los morros')).toBe('San Juan de los Morros');
    expect(nombreDeCiudad('Mérida')).toBe('Mérida');
  });
});

describe('ciudadCercana', () => {
  const nombres = ['Caracas', 'Valencia', 'Mérida', 'Pueblo Desconocido'];
  it('elige la más próxima', () => {
    expect(ciudadCercana({ lat: 10.47, lng: -66.8 }, nombres)).toBe('Caracas');
    expect(ciudadCercana({ lat: 8.6, lng: -71.1 }, nombres)).toBe('Mérida');
  });
  it('sin ciudades conocidas, ninguna', () => {
    expect(ciudadCercana({ lat: 10, lng: -66 }, ['Pueblo Desconocido'])).toBeNull();
  });
});
