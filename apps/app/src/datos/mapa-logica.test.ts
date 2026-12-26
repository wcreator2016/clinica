import { describe, expect, it } from 'vitest';
import type { Lugar } from './lugares';
import { direccionLugar, mismoSitio, nombreLugar, puntosDe, recuadroDe } from './mapa-logica';

const lugar = (clave: string, lat: number, lng: number): Lugar => ({
  clave, tipo: 'farmacia', titulo: clave, sede: null, direccion: 'Av. 1', ciudad: 'Caracas', medicos: [], fotoUrl: null, enlace: null, lat, lng,
});
const a = lugar('a', 10.5, -66.9);
const b = lugar('b', 10.50001, -66.90001);
const c = lugar('c', 8.6, -71.1);

describe('mapa de la app', () => {
  it('pone la longitud primero y conserva la clave', () => {
    expect(puntosDe([a]).features[0]).toMatchObject({ properties: { clave: 'a', tipo: 'farmacia' }, geometry: { coordinates: [-66.9, 10.5] } });
  });
  it('encuadra todos los lugares', () => {
    const [oeste, sur, este, norte] = recuadroDe([a, c])!;
    expect(oeste).toBeLessThan(-71.1);
    expect(sur).toBeLessThan(8.6);
    expect(este).toBeGreaterThan(-66.9);
    expect(norte).toBeGreaterThan(10.5);
    expect(recuadroDe([])).toBeNull();
  });
  it('junta los lugares del mismo edificio, con el tocado primero', () => {
    expect(mismoSitio([a, b, c], 'b').map((l) => l.clave)).toEqual(['b', 'a']);
    expect(mismoSitio([a, b, c], 'x')).toEqual([]);
  });
  it('no repite la ciudad si ya está en la dirección', () => {
    expect(direccionLugar({ direccion: 'Av. 1', ciudad: 'Caracas' })).toBe('Av. 1, Caracas');
    expect(direccionLugar({ direccion: 'Av. 1, Caracas', ciudad: 'Caracas' })).toBe('Av. 1, Caracas');
    expect(nombreLugar({ titulo: 'Vista Serena', sede: 'Sede 1' })).toBe('Vista Serena · Sede 1');
  });
});
