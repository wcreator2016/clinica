import { describe, expect, it } from 'vitest';
import type { Direccion } from '@/api/cliente';
import { consultorioVigente, dentroDeZona, direccionVigente, type EleccionConsultorio, soltarPedido } from './reserva-logica';

// Una profesional con consultorio (hora libre a las 8:00) y a domicilio (hora libre a las 18:00).
const CONSULTORIO = { medicoConsultorioId: 'consultorio', proximaHora: { inicio: '2026-12-14T12:00:00Z' } };
const DOMICILIO = { medicoConsultorioId: 'domicilio', proximaHora: { inicio: '2026-12-14T22:00:00Z' } };
const AMBOS = [DOMICILIO, CONSULTORIO] as Parameters<typeof consultorioVigente>[2];
// La misma, pero con la hora más próxima a domicilio (el caso que vio el QA).
const DOMICILIO_ANTES = [
  { ...DOMICILIO, proximaHora: { inicio: '2026-12-14T11:00:00Z' } },
  CONSULTORIO,
] as Parameters<typeof consultorioVigente>[2];

const inicio: EleccionConsultorio = { elegido: null, usarPedido: true };

/** Lo que hace la ficha al tocar un día o una hora: soltar lo pedido y volver a calcular. */
function tocarDia(eleccion: EleccionConsultorio, pedido?: string, consultorios = AMBOS) {
  const nueva = soltarPedido(eleccion, consultorioVigente(eleccion, pedido, consultorios));
  return { eleccion: nueva, vigente: consultorioVigente(nueva, pedido, consultorios) };
}

describe('consultorio a la vista al cambiar de día (regresión del QA)', () => {
  it('sin nada pedido, empieza por la hora más próxima y se queda ahí', () => {
    expect(consultorioVigente(inicio, undefined, AMBOS)).toBe('consultorio');
    expect(tocarDia(inicio).vigente).toBe('consultorio');
  });

  it('con el consultorio pedido en la dirección, no pasa a domicilio', () => {
    const pedido = 'consultorio';
    expect(consultorioVigente(inicio, pedido, DOMICILIO_ANTES)).toBe('consultorio');
    const tras = tocarDia(inicio, pedido, DOMICILIO_ANTES);
    expect(tras.vigente).toBe('consultorio');
    // Y un segundo cambio de día tampoco lo mueve.
    expect(tocarDia(tras.eleccion, pedido, DOMICILIO_ANTES).vigente).toBe('consultorio');
  });

  it('al volver del acceso con domicilio pedido, no vuelve al consultorio', () => {
    const pedido = 'domicilio';
    expect(consultorioVigente(inicio, pedido, AMBOS)).toBe('domicilio');
    expect(tocarDia(inicio, pedido).vigente).toBe('domicilio');
  });

  it('lo que la persona eligió a mano manda sobre lo pedido', () => {
    const elegida: EleccionConsultorio = { elegido: 'consultorio', usarPedido: false };
    expect(tocarDia(elegida, 'domicilio').vigente).toBe('consultorio');
  });

  it('un consultorio pedido que ya no existe se ignora', () => {
    expect(consultorioVigente(inicio, 'otro', AMBOS)).toBe('consultorio');
  });

  it('mientras carga el perfil no hay consultorio', () => {
    expect(consultorioVigente(inicio, 'consultorio', null)).toBeNull();
  });
});

describe('cobertura a domicilio', () => {
  // Zona de 5 km en Maturín.
  const zona = { lat: 9.756958, lng: -63.197837, radioKm: 5 };
  const direccion = (id: string, lat: number, lng: number): Direccion => ({
    id,
    nombre: id,
    direccion: 'Calle 1',
    referencia: 'Portón verde',
    ciudad: 'Maturín',
    lat,
    lng,
  });
  const cerca = direccion('cerca', 9.76, -63.195); // ≈ 0,4 km
  const lejos = direccion('lejos', 9.877, -63.1978); // ≈ 13 km

  it('distingue una dirección dentro de la zona de una fuera', () => {
    expect(dentroDeZona(cerca, zona)).toBe(true);
    expect(dentroDeZona(lejos, zona)).toBe(false);
  });

  it('no avisa en falso justo en el borde', () => {
    // 5 km al norte (1° de latitud ≈ 111,2 km).
    expect(dentroDeZona({ lat: zona.lat + 5 / 111.2, lng: zona.lng }, zona)).toBe(true);
    expect(dentroDeZona({ lat: zona.lat + 5.2 / 111.2, lng: zona.lng }, zona)).toBe(false);
  });

  it('sin radio no hay zona que comprobar', () => {
    expect(dentroDeZona(lejos, { ...zona, radioKm: null })).toBe(true);
    expect(dentroDeZona(lejos, null)).toBe(true);
  });

  it('sin elección, propone la primera dirección dentro de la zona', () => {
    expect(direccionVigente([lejos, cerca], null, zona)).toBe('cerca');
    // Si ninguna está dentro, la primera (y la ficha avisa que queda fuera).
    expect(direccionVigente([lejos], null, zona)).toBe('lejos');
  });

  it('respeta la dirección elegida aunque quede fuera', () => {
    expect(direccionVigente([cerca, lejos], 'lejos', zona)).toBe('lejos');
    expect(direccionVigente([cerca], 'borrada', zona)).toBe('cerca');
    expect(direccionVigente(null, null, zona)).toBeNull();
  });
});
