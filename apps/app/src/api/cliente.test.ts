import { afterEach, describe, expect, it, vi } from 'vitest';
import { pedir } from './cliente';

const responder = (cuerpo: BodyInit | null, status = 200) => vi.stubGlobal('fetch', async () => new Response(cuerpo, { status }));
const cortada = () => new ReadableStream({ start: (c) => c.error(new Error('conexión cortada')) });

afterEach(() => vi.unstubAllGlobals());

describe('pedir', () => {
  it('devuelve los datos', async () => {
    responder('{"mensajes":1}');
    expect(await pedir('/x')).toEqual({ mensajes: 1 });
  });

  it('una respuesta correcta y vacía es null', async () => {
    responder('');
    expect(await pedir('/x')).toBeNull();
  });

  it('si la respuesta llega a medias, avisa de la conexión en vez de darla por buena', async () => {
    responder('{"mensajes":');
    await expect(pedir('/x')).rejects.toMatchObject({ codigo: 'sin_conexion' });
    responder(cortada());
    await expect(pedir('/x')).rejects.toMatchObject({ codigo: 'sin_conexion' });
  });

  it('un error sin contenido legible conserva su estado', async () => {
    responder('<html>', 502);
    await expect(pedir('/x')).rejects.toMatchObject({ estado: 502, message: 'Algo salió mal. Inténtalo de nuevo.' });
  });
});
