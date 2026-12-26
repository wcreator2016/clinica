import { describe, expect, it } from 'vitest';
import { leerToque, rutaDeAviso } from './avisos-rutas';

const id = '3f0c1d2e-0000-4000-8000-000000000001';

describe('avisos: a qué pantalla llevan', () => {
  it('según quién lo recibe', () => {
    expect(rutaDeAviso('cita', 'paciente')).toBe('/citas');
    expect(rutaDeAviso('cita', 'medico')).toBe('/agenda');
    expect(rutaDeAviso('servicio', 'negocio')).toBe('/negocio');
    expect(rutaDeAviso('horarios', 'medico')).toBe('/agenda');
    expect(rutaDeAviso('perfil', 'paciente')).toBeNull();
    expect(rutaDeAviso('equipo', 'paciente')).toBeNull();
  });
  it('lee la notificación tocada y descarta lo que no reconoce', () => {
    expect(leerToque({ conversacion: id })).toEqual({ conversacion: id });
    expect(leerToque({ aviso: id, destino: 'cita' })).toEqual({ aviso: id, destino: 'cita' });
    expect(leerToque({ conversacion: '../admin' })).toBeNull();
    expect(leerToque({})).toBeNull();
    expect(leerToque(undefined)).toBeNull();
  });
});
