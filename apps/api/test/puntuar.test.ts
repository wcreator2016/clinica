import { describe, expect, it } from 'vitest';
import { puntuar } from '../src/citas/avisos';

describe('puntuar (textos de los avisos)', () => {
  it('quita el punto doble tras un motivo que ya termina en punto', () => {
    expect(puntuar('no fue aceptada: Ese día no tengo hueco.. Puedes pedir otra hora.')).toBe(
      'no fue aceptada: Ese día no tengo hueco. Puedes pedir otra hora.',
    );
  });
  it('quita el punto doble tras «p. m.» al final de la frase', () => {
    expect(puntuar('Responde antes del vie, 11 dic., 2:08 p. m..')).toBe('Responde antes del vie, 11 dic., 2:08 p. m.');
    expect(puntuar('en lugar del sáb, 12 dic., 3:00 p. m.. Responde')).toBe('en lugar del sáb, 12 dic., 3:00 p. m. Responde');
  });
  it('no deja punto tras «?», «!» o «…»', () => {
    expect(puntuar('quedó cancelada: ¿Puedes otro día?. Puedes')).toBe('quedó cancelada: ¿Puedes otro día? Puedes');
    expect(puntuar('motivo: ¡Urgencia!.')).toBe('motivo: ¡Urgencia!');
  });
  it('respeta los puntos suspensivos y los textos ya correctos', () => {
    expect(puntuar('Lo siento... Puedes pedir otra hora.')).toBe('Lo siento... Puedes pedir otra hora.');
    expect(puntuar('sáb, 12 dic., 8:00 a. m. con Andrés.')).toBe('sáb, 12 dic., 8:00 a. m. con Andrés.');
  });
});
