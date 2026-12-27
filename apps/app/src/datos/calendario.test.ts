import { describe, expect, it } from 'vitest';
import { copiaDeSemana, diasDelMes, fechaLarga, moverMes, nombreMes, tramoNuevo } from './calendario';
import { enVenezuela, puntoDeCiudad } from './ciudades';

describe('calendario del médico', () => {
  it('muestra semanas enteras de lunes a domingo', () => {
    const dias = diasDelMes('2026-12');
    expect(dias[0]).toBe('2026-11-30');
    expect(dias.at(-1)).toBe('2027-01-03');
    expect(dias.length % 7).toBe(0);
  });
  it('escribe fechas y meses, y cambia de año', () => {
    expect(fechaLarga('2026-12-28')).toBe('Lunes 28 de diciembre');
    expect(nombreMes(moverMes('2026-12', 1))).toBe('Enero 2027');
  });
  it('copia una semana a la siguiente solo donde cambia algo', () => {
    const t = { medicoConsultorioId: 'a', inicio: '08:00', fin: '12:00', duracionMinutos: 30, tipo: 'automatica' as const };
    // Martes 29 cerrado solo ese día; el jueves 7 de la semana siguiente, también cerrado.
    const cerrados = ['2026-12-29', '2027-01-07'];
    const dia = (f: string) => ({ ajustado: cerrados.includes(f), bloques: cerrados.includes(f) ? [] : [t] });
    expect(copiaDeSemana('2026-12-31', '2026-12-26', dia)).toEqual([
      { fecha: '2027-01-05', bloques: [] },
      { fecha: '2027-01-07', bloques: [t] },
    ]);
    expect(copiaDeSemana('2026-12-31', '2027-01-06', dia)).toEqual([{ fecha: '2027-01-07', bloques: [t] }]);
    expect(copiaDeSemana('2027-01-12', '2026-12-26', dia)).toEqual([]);
  });
  it('propone horas a continuación de las que hay', () => {
    expect(tramoNuevo([], 'a')).toMatchObject({ medicoConsultorioId: 'a', inicio: '08:00', fin: '12:00' });
    const t = { medicoConsultorioId: 'b', inicio: '09:00', fin: '13:30', duracionMinutos: 45, tipo: 'automatica' as const };
    expect(tramoNuevo([t], 'a')).toMatchObject({ medicoConsultorioId: 'b', inicio: '13:30', fin: '17:30', duracionMinutos: 45 });
  });
});

describe('ciudades', () => {
  it('las reconoce sin acentos ni mayúsculas', () => {
    expect(puntoDeCiudad(' MÉRIDA ')).toEqual({ lat: 8.589, lng: -71.145 });
    expect(puntoDeCiudad('Otra')).toBeNull();
    expect(puntoDeCiudad(null)).toBeNull();
  });
  it('distingue lo que queda fuera de Venezuela', () => {
    expect(enVenezuela({ lat: 10.5, lng: -66.9 })).toBe(true);
    expect(enVenezuela({ lat: 4.7, lng: -74 })).toBe(false);
  });
});
