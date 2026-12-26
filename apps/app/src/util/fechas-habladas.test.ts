import { describe, expect, it } from 'vitest';
import { diaHablado, horaHablada, saludo } from './fechas';

describe('fechas como se dicen', () => {
  it('dice la hora con la parte del día, en hora de Caracas', () => {
    expect(horaHablada('2026-12-28T12:00:00.000Z')).toEqual({ reloj: '8:00', parte: 'de la mañana' });
    expect(horaHablada('2026-12-28T16:30:00.000Z')).toEqual({ reloj: '12:30', parte: 'del mediodía' });
    expect(horaHablada('2026-12-28T19:05:00.000Z')).toEqual({ reloj: '3:05', parte: 'de la tarde' });
    expect(horaHablada('2026-12-29T00:00:00.000Z')).toEqual({ reloj: '8:00', parte: 'de la noche' });
    expect(horaHablada('2026-12-28T04:15:00.000Z')).toEqual({ reloj: '12:15', parte: 'de la mañana' });
  });

  it('nombra el día', () => {
    const ahora = new Date('2026-12-27T02:00:00.000Z'); // 26 de diciembre, 10 de la noche en Caracas
    expect(diaHablado('2026-12-27T03:00:00.000Z', ahora)).toBe('Hoy');
    expect(diaHablado('2026-12-27T14:00:00.000Z', ahora)).toBe('Mañana');
    expect(diaHablado('2026-12-28T12:00:00.000Z', ahora)).toBe('Lunes 28');
  });

  it('saluda según la hora de Caracas', () => {
    expect(saludo(new Date('2026-12-28T12:00:00.000Z'))).toBe('Buenos días');
    expect(saludo(new Date('2026-12-28T18:00:00.000Z'))).toBe('Buenas tardes');
    expect(saludo(new Date('2026-12-28T01:00:00.000Z'))).toBe('Buenas noches');
  });
});
