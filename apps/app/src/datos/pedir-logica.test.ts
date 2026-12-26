import { describe, expect, it } from 'vitest';
import { conHoraLibre, horaVecina } from './pedir-logica';

const medico = (nombre: string, inicio: string | null) => ({ nombre, proximaHora: inicio ? { inicio, tipo: 'automatica' as const } : null });

describe('pedir una cita paso a paso', () => {
  it('muestra solo a quien tiene hora libre, empezando por el que puede antes', () => {
    const lista = [medico('Ana', '2026-12-29T12:00:00Z'), medico('Beto', null), medico('Carla', '2026-12-28T12:00:00Z'), medico('Alba', '2026-12-29T12:00:00Z')];
    expect(conHoraLibre(lista).map((m) => m.nombre)).toEqual(['Carla', 'Alba', 'Ana']);
    expect(lista[0].nombre).toBe('Ana'); // no cambia la lista recibida
  });

  it('pasa a la hora siguiente o anterior, también entre días, y se detiene en los extremos', () => {
    const horas = ['2026-12-28T12:00:00Z', '2026-12-28T12:30:00Z', '2026-12-29T12:00:00Z'].map((inicio) => ({ inicio }));
    expect(horaVecina(horas, horas[1], 1)).toBe(horas[2]);
    expect(horaVecina(horas, horas[1], -1)).toBe(horas[0]);
    expect(horaVecina(horas, horas[0], -1)).toBeNull();
    expect(horaVecina(horas, horas[2], 1)).toBeNull();
    expect(horaVecina(horas, null, 1)).toBeNull();
  });
});
