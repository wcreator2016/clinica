import { describe, expect, it } from 'vitest';
import { precioDual } from '@/util/precio';
import { conHoraLibre, filtrarOpciones, porPartes } from './pedir-logica';

const medico = (nombre: string, inicio: string | null) => ({ nombre, proximaHora: inicio ? { inicio, tipo: 'automatica' as const } : null });

describe('pedir una cita paso a paso', () => {
  it('muestra solo a quien tiene hora libre, empezando por el que puede antes', () => {
    const lista = [medico('Ana', '2026-12-29T12:00:00Z'), medico('Beto', null), medico('Carla', '2026-12-28T12:00:00Z'), medico('Alba', '2026-12-29T12:00:00Z')];
    expect(conHoraLibre(lista).map((m) => m.nombre)).toEqual(['Carla', 'Alba', 'Ana']);
    expect(lista[0].nombre).toBe('Ana'); // no cambia la lista recibida
  });

  it('filtra por hoy y ordena por precio, sin tarifa al final', () => {
    const con = (nombre: string, inicio: string, precioUsd: number | null) => ({ ...medico(nombre, inicio), precioUsd });
    const lista = [con('Ana', '2026-12-28T12:00:00Z', null), con('Beto', '2026-12-28T13:00:00Z', 40), con('Carla', '2026-12-29T12:00:00Z', 20)];
    const esHoy = (iso: string) => iso.startsWith('2026-12-28');
    expect(filtrarOpciones(lista, { hoy: false, barato: true }, esHoy).map((m) => m.nombre)).toEqual(['Carla', 'Beto', 'Ana']);
    expect(filtrarOpciones(lista, { hoy: true, barato: false }, esHoy).map((m) => m.nombre)).toEqual(['Ana', 'Beto']);
  });

  it('reparte las horas en mañana, tarde y noche', () => {
    const horas = ['T08:00', 'T11:30', 'T12:00', 'T19:00'].map((inicio) => ({ inicio }));
    const partes = porPartes(horas, (iso) => Number(iso.slice(1, 3)));
    expect(partes.map((p) => [p.parte, p.turnos.length])).toEqual([['Mañana', 2], ['Tarde', 1], ['Noche', 1]]);
    expect(porPartes(horas.slice(0, 1), () => 8).map((p) => p.parte)).toEqual(['Mañana']);
  });
});

describe('precio en dólares y bolívares', () => {
  it('usa la tasa si la hay', () => {
    expect(precioDual(40, { valor: 54.5 })).toEqual({ usd: 'USD 40', bs: 'Bs. 2.180 BCV' });
    expect(precioDual(40, null)).toEqual({ usd: 'USD 40', bs: null });
    expect(precioDual(null, { valor: 54.5 })).toEqual({ usd: 'A consultar', bs: null });
    expect(precioDual(0, { valor: 54.5 })).toEqual({ usd: 'Gratis', bs: null });
  });
});
