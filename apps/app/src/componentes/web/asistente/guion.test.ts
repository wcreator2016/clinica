import { describe, expect, it } from 'vitest';
import { interpretar } from './guion';

const leer = (t: string) => interpretar(t, ['Cardiología', 'Pediatría', 'Medicina general'], ['Caracas', 'San Cristóbal', 'Mérida']);
const ruta = (t: string) => {
  const r = leer(t);
  return r.tipo === 'ir' ? decodeURIComponent(r.ruta) : r;
};

describe('asistente guiado', () => {
  it('junta especialidad y ciudad', () => {
    expect(ruta('Busco un cardiólogo en Caracas')).toBe('/buscar?q=Cardiología&ciudad=Caracas');
    expect(ruta('¿pediatra en san cristobal?')).toBe('/buscar?q=Pediatría&ciudad=San Cristóbal');
    expect(ruta('cardiólogo')).toBe('/buscar?q=Cardiología');
  });
  it('lleva la ciudad también a farmacias, clínicas y médicos', () => {
    expect(ruta('farmacias en Mérida')).toBe('/buscar?ver=farmacias&ciudad=Mérida');
    expect(ruta('clínicas en Caracas')).toBe('/buscar?ver=clinicas&ciudad=Caracas');
    expect(ruta('un médico en Caracas')).toBe('/buscar?ciudad=Caracas');
    expect(ruta('clínicas')).toBe('/buscar?ver=clinicas');
  });
  it('los planes y precios de Sanu van a /planes', () => {
    for (const t of ['¿Cuánto cuesta un plan para clínicas?', 'suscripción', 'precio para registrar mi farmacia', '¿Cuánto cobra Sanu?']) {
      expect(ruta(t)).toBe('/planes');
    }
  });
  it('el precio de una consulta no es un plan, y lo urgente va primero', () => {
    expect(ruta('cuánto cuesta un cardiólogo')).toBe('/buscar?q=Cardiología');
    expect(leer('es una urgencia, plan de clínica')).toEqual({ tipo: 'paso', paso: 'urgencia' });
  });
});
