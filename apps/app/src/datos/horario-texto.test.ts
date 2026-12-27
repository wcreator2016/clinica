import { describe, expect, it } from 'vitest';
import { estadoHorario, metrosEntre, porCercania } from './horario-texto';

// Caracas va cuatro horas por detrás de UTC. El 26 de diciembre de 2026 es sábado.
const caracas = (dia: number, hora: string) => new Date(`2026-12-${dia}T${hora}:00-04:00`);
const MIXTO = 'Lunes a sábado, 8:00 a. m. a 9:00 p. m.; domingos, 9:00 a. m. a 2:00 p. m.';

describe('estadoHorario', () => {
  it('reconoce los que no cierran', () => {
    expect(estadoHorario('Lunes a domingo, 24 horas')).toBe('24h');
    expect(estadoHorario('Todos los días, 24 horas')).toBe('24h');
    expect(estadoHorario('Lunes a domingo, 24 horas (emergencias)')).toBe('24h');
  });
  it('mira el día y la hora de Caracas', () => {
    expect(estadoHorario(MIXTO, caracas(26, '20:59'))).toBe('abierto');
    expect(estadoHorario(MIXTO, caracas(26, '21:00'))).toBe('cerrado');
    expect(estadoHorario(MIXTO, caracas(27, '13:59'))).toBe('abierto');
    expect(estadoHorario(MIXTO, caracas(27, '15:00'))).toBe('cerrado');
    expect(estadoHorario('Lunes a viernes, 7:00 a. m. a 4:00 p. m. (ejemplo)', caracas(26, '10:00'))).toBe('cerrado');
    expect(estadoHorario('Lunes a viernes, 7:00 a. m. a 12:00 p. m.', caracas(28, '11:30'))).toBe('abierto');
  });
  it('sigue abierto pasada la medianoche', () => {
    expect(estadoHorario('Viernes y sábados, 6:00 p. m. a 2:00 a. m.', caracas(27, '01:00'))).toBe('abierto');
    expect(estadoHorario('Viernes y sábados, 6:00 p. m. a 2:00 a. m.', caracas(27, '03:00'))).toBe('cerrado');
  });
  it('si no lo entiende, no dice nada', () => {
    for (const t of [null, '', 'Llamar antes', 'Lunes a viernes, mañana y tarde', '8 a 5']) expect(estadoHorario(t)).toBeNull();
  });
});

describe('cercanía', () => {
  const yo = { lat: 10.5, lng: -66.9 };
  it('mide en metros y ordena', () => {
    expect(metrosEntre(yo, { lat: 10.51, lng: -66.9 })).toBeCloseTo(1112, -1);
    const lejos = { lat: 10.6, lng: -66.9 };
    const cerca = { lat: 10.501, lng: -66.9 };
    expect(porCercania([lejos, cerca], yo)).toEqual([cerca, lejos]);
  });
});
