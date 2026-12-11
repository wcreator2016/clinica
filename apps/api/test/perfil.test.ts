/** Perfil: datos personales, foto sin metadatos, contraseña y familiares, siempre de la propia cuenta. */
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import argon2 from 'argon2';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { limpiarJpeg } from '../src/comun/jpeg';
import { crearMedico, crearPaciente, type Entorno, type Paciente, prepararEntorno } from './utilidades';

let e: Entorno;
let carpeta: string;
beforeAll(async () => {
  carpeta = mkdtempSync(path.join(tmpdir(), 'clinic-fotos-'));
  process.env.CARPETA_ARCHIVOS = carpeta;
  e = await prepararEntorno();
});
afterAll(async () => {
  await e?.cerrar();
});

const pedir = (p: Paciente, ruta: string, metodo = 'GET', cuerpo?: unknown) =>
  fetch(`${e.url}${ruta}`, {
    method: metodo,
    headers: { authorization: `Bearer ${p.token}`, ...(cuerpo === undefined ? {} : { 'content-type': 'application/json' }) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });

const segmento = (marcador: number, datos: Buffer) => {
  const cabecera = Buffer.alloc(4);
  cabecera.writeUInt16BE(0xff00 | marcador, 0);
  cabecera.writeUInt16BE(datos.length + 2, 2);
  return Buffer.concat([cabecera, datos]);
};

/** JPEG mínimo con un bloque EXIF que «lleva» una ubicación GPS. */
const jpegConExif = Buffer.concat([
  Buffer.from([0xff, 0xd8]),
  segmento(0xe0, Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'latin1')),
  segmento(0xe1, Buffer.from('Exif\0\0GPS 10.4806N 66.9036W', 'latin1')),
  segmento(0xdb, Buffer.alloc(65, 1)),
  segmento(0xda, Buffer.alloc(10, 2)),
  Buffer.from([0x12, 0x34, 0x56, 0xff, 0xd9]),
]);

describe('Limpieza de fotos', () => {
  it('quita el EXIF y conserva la imagen', () => {
    const limpia = limpiarJpeg(jpegConExif);
    expect(limpia).not.toBeNull();
    expect(limpia!.includes(Buffer.from('Exif'))).toBe(false);
    expect(limpia!.includes(Buffer.from('JFIF'))).toBe(true);
    expect(limpia!.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]));
  });

  it('rechaza lo que no es JPEG', () => {
    expect(limpiarJpeg(Buffer.from('<svg onload="alert(1)"></svg>'))).toBeNull();
    expect(limpiarJpeg(Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00]))).toBeNull();
  });
});

describe('Datos personales', () => {
  it('guarda y devuelve los datos, con la cédula normalizada', async () => {
    const p = await crearPaciente(e.pool);
    const r = await pedir(p, '/perfil', 'PATCH', {
      nombre: 'María Pérez',
      telefono: '+58 412 123 4567',
      cedula: '12.345.678',
      fechaNacimiento: '1990-05-20',
      sexo: 'femenino',
      estadoRegion: 'Monagas',
      ciudad: 'Maturín',
    });
    expect(r.status).toBe(200);
    const perfil = await (await pedir(p, '/perfil')).json();
    expect(perfil).toMatchObject({
      nombre: 'María Pérez',
      telefono: '+58 412 123 4567',
      cedula: 'V-12345678',
      fechaNacimiento: '1990-05-20',
      sexo: 'femenino',
      estadoRegion: 'Monagas',
      ciudad: 'Maturín',
      tieneClave: true,
      fotoUrl: null,
    });
  });

  it('deja intacto lo que no se envía y vacía lo que llega en blanco', async () => {
    const p = await crearPaciente(e.pool);
    await pedir(p, '/perfil', 'PATCH', { cedula: 'V-11111111', ciudad: 'Caracas' });
    await pedir(p, '/perfil', 'PATCH', { ciudad: '' });
    const perfil = await (await pedir(p, '/perfil')).json();
    expect(perfil.cedula).toBe('V-11111111');
    expect(perfil.ciudad).toBeNull();
  });

  it('explica qué campo falla y no acepta campos desconocidos', async () => {
    const p = await crearPaciente(e.pool);
    const mala = await pedir(p, '/perfil', 'PATCH', { sexo: 'otro', fechaNacimiento: '2999-01-01' });
    expect(mala.status).toBe(400);
    const campos = (await mala.json()).detalle.map((d: { campo: string }) => d.campo).sort();
    expect(campos).toEqual(['fechaNacimiento', 'sexo']);
    const extra = await pedir(p, '/perfil', 'PATCH', { rol: 'admin' });
    expect(extra.status).toBe(400);
  });

  it('pide sesión', async () => {
    expect((await fetch(`${e.url}/perfil`)).status).toBe(401);
  });
});

describe('Foto de perfil', () => {
  it('guarda el JPEG sin metadatos y lo sirve', async () => {
    const p = await crearPaciente(e.pool);
    const r = await fetch(`${e.url}/perfil/foto`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${p.token}`, 'content-type': 'image/jpeg' },
      body: jpegConExif,
    });
    expect(r.status).toBe(200);
    const { fotoUrl } = await r.json();
    expect(fotoUrl).toMatch(/\/archivos\/[0-9a-f-]{36}\.jpg$/);

    const archivos = readdirSync(carpeta);
    const guardado = readFileSync(path.join(carpeta, archivos.find((a) => fotoUrl.endsWith(a))!));
    expect(guardado.includes(Buffer.from('Exif'))).toBe(false);

    const servida = await fetch(`${e.url}/archivos/${fotoUrl.split('/').pop()}`);
    expect(servida.status).toBe(200);
    expect(servida.headers.get('content-type')).toBe('image/jpeg');
    expect(servida.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('rechaza otros formatos y nombres de archivo inventados', async () => {
    const p = await crearPaciente(e.pool);
    const png = await fetch(`${e.url}/perfil/foto`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${p.token}`, 'content-type': 'image/png' },
      body: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
    });
    expect(png.status).toBe(415);
    const falsa = await fetch(`${e.url}/perfil/foto`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${p.token}`, 'content-type': 'image/jpeg' },
      body: Buffer.from('no es una imagen'),
    });
    expect(falsa.status).toBe(400);
    expect((await fetch(`${e.url}/archivos/..%2F..%2Fpackage.json`)).status).toBe(404);
  });

  it('al cambiarla borra la anterior, y se puede quitar', async () => {
    const p = await crearPaciente(e.pool);
    const subir = () =>
      fetch(`${e.url}/perfil/foto`, {
        method: 'PUT',
        headers: { authorization: `Bearer ${p.token}`, 'content-type': 'image/jpeg' },
        body: jpegConExif,
      }).then((r) => r.json());
    const primera = (await subir()).fotoUrl.split('/').pop();
    await subir();
    expect(readdirSync(carpeta)).not.toContain(primera);
    expect((await pedir(p, '/perfil/foto', 'DELETE')).status).toBe(204);
    expect((await (await pedir(p, '/perfil')).json()).fotoUrl).toBeNull();
  });

  it('la del médico sale en el directorio', async () => {
    const m = await crearMedico(e.pool, 'Médica con foto');
    await e.pool.query(`update usuario set foto = '00000000-0000-4000-8000-000000000000.jpg' where id = $1`, [m.id]);
    const lista = await (await fetch(`${e.url}/medicos`)).json();
    const fila = lista.find((x: { medicoId: string }) => x.medicoId === m.id);
    expect(fila.fotoUrl).toMatch(/\/archivos\/00000000-0000-4000-8000-000000000000\.jpg$/);
    expect(fila.foto).toBeUndefined();
  });
});

describe('Contraseña', () => {
  it('pide la actual, la cambia y cierra las demás sesiones', async () => {
    const p = await crearPaciente(e.pool);
    await e.pool.query(`update usuario set clave_hash = $2 where id = $1`, [p.id, await argon2.hash('clave-vieja-1')]);
    const otro = randomBytes(32).toString('base64url');
    await e.pool.query(`insert into sesion (usuario_id, token_hash, expira_en) values ($1, $2, now() + interval '1 day')`, [
      p.id,
      createHash('sha256').update(otro).digest('hex'),
    ]);

    const mal = await pedir(p, '/perfil/clave', 'POST', { actual: 'no-es', nueva: 'clave-nueva-1' });
    expect(mal.status).toBe(400);
    expect((await mal.json()).detalle[0].campo).toBe('actual');

    expect((await pedir(p, '/perfil/clave', 'POST', { actual: 'clave-vieja-1', nueva: 'clave-nueva-1' })).status).toBe(204);
    expect((await pedir(p, '/perfil')).status).toBe(200);
    expect((await pedir({ id: p.id, token: otro }, '/perfil')).status).toBe(401);
  });

  it('permite crear una si la cuenta solo entraba con Google', async () => {
    const p = await crearPaciente(e.pool);
    await e.pool.query(`update usuario set clave_hash = null where id = $1`, [p.id]);
    expect((await pedir(p, '/perfil/clave', 'POST', { nueva: 'clave-nueva-1' })).status).toBe(204);
    expect((await (await pedir(p, '/perfil')).json()).tieneClave).toBe(true);
  });
});

describe('Familiares', () => {
  it('se agregan, editan y quitan, y nadie más los ve', async () => {
    const p = await crearPaciente(e.pool);
    const ajeno = await crearPaciente(e.pool);
    const creado = await (
      await pedir(p, '/familiares', 'POST', { nombre: 'Luis Pérez', parentesco: 'Hijo', cedula: '30111222', fechaNacimiento: '2015-03-02' })
    ).json();
    expect(creado).toMatchObject({ nombre: 'Luis Pérez', parentesco: 'Hijo', cedula: 'V-30111222', fechaNacimiento: '2015-03-02' });

    expect(await (await pedir(ajeno, '/familiares')).json()).toEqual([]);
    expect((await pedir(ajeno, `/familiares/${creado.id}`, 'PUT', { nombre: 'Otro', parentesco: 'Hijo' })).status).toBe(404);
    expect((await pedir(ajeno, `/familiares/${creado.id}`, 'DELETE')).status).toBe(404);

    const editado = await (await pedir(p, `/familiares/${creado.id}`, 'PUT', { nombre: 'Luis A. Pérez', parentesco: 'Hijo' })).json();
    expect(editado).toMatchObject({ nombre: 'Luis A. Pérez', cedula: null });

    expect((await pedir(p, `/familiares/${creado.id}`, 'DELETE')).status).toBe(204);
    expect(await (await pedir(p, '/familiares')).json()).toEqual([]);
  });
});

describe('Resumen profesional del médico', () => {
  /** Médico de prueba con una sesión abierta, para llamar a sus rutas. */
  const medicoConSesion = async (nombre: string) => {
    const m = await crearMedico(e.pool, nombre);
    const token = randomBytes(32).toString('base64url');
    await e.pool.query(`insert into sesion (usuario_id, token_hash, expira_en) values ($1, $2, now() + interval '1 day')`, [
      m.id,
      createHash('sha256').update(token).digest('hex'),
    ]);
    return { ...m, token } as typeof m & Paciente;
  };
  const resumen = {
    presentacion: '  Atiendo a niños y adolescentes.  ',
    habilidades: ['Vacunación infantil', 'vacunación infantil', '', 'Asma infantil'],
    idiomas: ['Español', 'Inglés'],
    formacion: [{ titulo: 'Médico cirujano', institucion: 'Universidad de prueba', anio: 2010 }],
    ejerceDesde: 2011,
  };

  it('se guarda limpio y sale en la ficha pública', async () => {
    const m = await medicoConSesion('Dra. Resumen');
    const r = await pedir(m, '/medico/resumen', 'PUT', resumen);
    expect(r.status).toBe(200);
    const guardado = await r.json();
    expect(guardado.presentacion).toBe('Atiendo a niños y adolescentes.');
    expect(guardado.habilidades).toEqual(['Vacunación infantil', 'Asma infantil']);
    expect(await (await pedir(m, '/medico/resumen')).json()).toEqual(guardado);

    const ficha = await (await fetch(`${e.url}/medicos/${m.id}`)).json();
    expect(ficha.habilidades).toEqual(['Vacunación infantil', 'Asma infantil']);
    expect(ficha.idiomas).toEqual(['Español', 'Inglés']);
    expect(ficha.formacion).toEqual([{ titulo: 'Médico cirujano', institucion: 'Universidad de prueba', anio: 2010 }]);
    expect(ficha.ejerceDesde).toBe(2011);
  });

  it('rechaza años imposibles, listas enormes y campos desconocidos', async () => {
    const m = await medicoConSesion('Dr. Validaciones');
    const prueba = async (cambio: object) => (await pedir(m, '/medico/resumen', 'PUT', { ...resumen, ...cambio })).status;
    expect(await prueba({ ejerceDesde: new Date().getFullYear() + 1 })).toBe(400);
    expect(await prueba({ habilidades: Array.from({ length: 16 }, (_, i) => `Habilidad ${i}`) })).toBe(400);
    expect(await prueba({ formacion: [{ titulo: 'X' }] })).toBe(400);
    expect(await prueba({ precio: 1 })).toBe(400);
  });

  it('solo lo usa un médico', async () => {
    const p = await crearPaciente(e.pool);
    expect((await pedir(p, '/medico/resumen')).status).toBe(403);
    expect((await pedir(p, '/medico/resumen', 'PUT', resumen)).status).toBe(403);
  });
});
