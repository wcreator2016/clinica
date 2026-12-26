import { describe, expect, it } from 'vitest';
import { citaVigente } from './citas-logica';

const AHORA = new Date('2026-12-26T16:00:00Z').getTime();
const cita = {
  estado: 'confirmada' as const,
  inicio: '2026-12-26T15:45:00Z',
  fin: '2026-12-26T16:15:00Z',
  inicioPropuesto: null,
  conservaHora: null,
};

describe('citaVigente', () => {
  it('cuenta la cita que viene y la que está en curso', () => {
    expect(citaVigente(cita, AHORA)).toBe(true);
    expect(citaVigente({ ...cita, inicio: '2026-12-28T12:00:00Z', fin: '2026-12-28T12:30:00Z' }, AHORA)).toBe(true);
  });
  it('no cuenta la que ya terminó aunque siga confirmada', () => {
    expect(citaVigente({ ...cita, inicio: '2026-12-15T22:00:00Z', fin: '2026-12-15T23:00:00Z' }, AHORA)).toBe(false);
  });
  it('no cuenta la cancelada aunque sea futura', () => {
    expect(citaVigente({ ...cita, estado: 'cancelada', fin: '2026-12-28T12:30:00Z' }, AHORA)).toBe(false);
  });
  it('con un cambio que reemplaza la hora, mira la hora propuesta; si la conserva, la original', () => {
    const cambio = {
      estado: 'cambio_propuesto' as const,
      inicio: '2026-12-26T13:00:00Z',
      fin: '2026-12-26T13:30:00Z',
      inicioPropuesto: '2026-12-28T13:00:00Z',
    };
    expect(citaVigente({ ...cambio, conservaHora: false }, AHORA)).toBe(true);
    expect(citaVigente({ ...cambio, conservaHora: true }, AHORA)).toBe(false);
  });
});
