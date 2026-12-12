/**
 * Atención a domicilio (propuesta v3, sección 5), de punta a punta contra PostgreSQL real:
 * la zona del profesional, las direcciones del paciente, la reserva solo dentro de la zona,
 * el margen de traslado (tras cada visita y entre el consultorio y la casa) y quién ve la dirección.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearMedico, crearPaciente, Entorno, fechaCaracas, horaCaracas, Medico, Paciente, prepararEntorno, reservar } from './utilidades';

let entorno: Entorno;
let medico: Medico;
let tokenMedico: string;
let zona: string;
let paciente: Paciente;
let dentro: string;
let fuera: string;

/** Centro de la zona (el mismo punto que los consultorios de prueba) y radio de 5 km. */
const CENTRO = { lat: 10.4806, lng: -66.9036 };

async function sesionPara(usuarioId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await entorno.pool.query(
    `insert into sesion (usuario_id, token_hash, expira_en) values ($1, $2, now() + interval '1 day')`,
    [usuarioId, createHash('sha256').update(token).digest('hex')],
  );
  return token;
}

async function pedir(metodo: string, ruta: string, token: string | null, cuerpo?: unknown) {
  const r = await fetch(`${entorno.url}${ruta}`, {
    method: metodo,
    headers: {
      ...(cuerpo === undefined ? {} : { 'content-type': 'application/json' }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      'idempotency-key': randomUUID(),
    },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  return { estado: r.status, cuerpo: r.status === 204 ? null : await r.json() };
}

async function nuevaDireccion(p: Paciente, lat: number, nombre = 'Casa') {
  const r = await pedir('POST', '/direcciones', p.token, {
    nombre,
    direccion: 'Calle de prueba, casa 1',
    referencia: 'Frente a la panadería',
    ciudad: 'Caracas',
    lat,
    lng: CENTRO.lng,
  });
  expect(r.estado).toBe(201);
  return r.cuerpo.id as string;
}

beforeAll(async () => {
  entorno = await prepararEntorno();
  medico = await crearMedico(entorno.pool, 'Enfermera de prueba');
  tokenMedico = await sesionPara(medico.id);

  const r = await pedir('PUT', '/medico/domicilio', tokenMedico, {
    activo: true,
    ciudad: 'Caracas',
    ...CENTRO,
    radioKm: 5,
    margenMinutos: 30,
    precioUsd: 20,
  });
  expect(r.estado).toBe(200);
  zona = r.cuerpo.zona.medicoConsultorioId;
  // Visitas de 60 minutos por la tarde, todos los días (los consultorios de prueba atienden por la mañana).
  for (let dia = 0; dia < 7; dia++) {
    await entorno.pool.query(
      `insert into horario (medico_consultorio_id, dia_semana, inicio, fin, duracion_minutos, tipo)
       values ($1, $2, '14:00', '18:00', 60, 'automatica')`,
      [zona, dia],
    );
  }

  paciente = await crearPaciente(entorno.pool);
  dentro = await nuevaDireccion(paciente, CENTRO.lat + 0.01); // ≈ 1 km al norte
  fuera = await nuevaDireccion(paciente, CENTRO.lat + 0.12, 'Casa de playa'); // ≈ 13 km
}, 60_000);

afterAll(async () => {
  await entorno?.cerrar();
});

describe('zona a domicilio del profesional', () => {
  it('se guarda una sola vez y se puede cambiar', async () => {
    const otra = await pedir('PUT', '/medico/domicilio', tokenMedico, {
      activo: true,
      ciudad: 'Caracas',
      ...CENTRO,
      radioKm: 5,
      margenMinutos: 30,
      precioUsd: 25,
    });
    expect(otra.cuerpo.zona.medicoConsultorioId).toBe(zona);
    expect(otra.cuerpo.zona.precioUsd).toBe(25);
  });

  it('rechaza radios y márgenes fuera de la lista', async () => {
    const r = await pedir('PUT', '/medico/domicilio', tokenMedico, {
      activo: true,
      ciudad: 'Caracas',
      ...CENTRO,
      radioKm: 7,
      margenMinutos: 30,
      precioUsd: null,
    });
    expect(r.estado).toBe(400);
  });

  it('un paciente no puede configurar una zona', async () => {
    const r = await pedir('PUT', '/medico/domicilio', paciente.token, {
      activo: true,
      ciudad: 'Caracas',
      ...CENTRO,
      radioKm: 5,
      margenMinutos: 0,
      precioUsd: null,
    });
    expect(r.estado).toBe(403);
  });
});

describe('direcciones del paciente', () => {
  it('cada paciente ve y cambia solo las suyas', async () => {
    const otro = await crearPaciente(entorno.pool);
    const lista = await pedir('GET', '/direcciones', otro.token);
    expect(lista.cuerpo).toEqual([]);
    const r = await pedir('PUT', `/direcciones/${dentro}`, otro.token, {
      nombre: 'Robada',
      direccion: 'Otra calle 123',
      referencia: 'Ninguna',
      lat: CENTRO.lat,
      lng: CENTRO.lng,
    });
    expect(r.estado).toBe(404);
  });

  it('exige punto de referencia', async () => {
    const r = await pedir('POST', '/direcciones', paciente.token, {
      nombre: 'Casa',
      direccion: 'Calle de prueba, casa 1',
      referencia: '',
      lat: CENTRO.lat,
      lng: CENTRO.lng,
    });
    expect(r.estado).toBe(400);
  });
});

describe('reservar a domicilio', () => {
  it('pide la dirección', async () => {
    const r = await reservar(entorno.url, paciente, { medicoConsultorioId: zona, inicio: horaCaracas(3, '14:00') });
    expect(r.estado).toBe(422);
    expect(r.cuerpo.error).toBe('falta_direccion');
  });

  it('no acepta una dirección fuera de la zona', async () => {
    const r = await reservar(entorno.url, paciente, {
      medicoConsultorioId: zona,
      inicio: horaCaracas(3, '14:00'),
      direccionId: fuera,
    } as never);
    expect(r.estado).toBe(422);
    expect(r.cuerpo.error).toBe('fuera_de_zona');
  });

  it('no acepta la dirección de otro paciente', async () => {
    const otro = await crearPaciente(entorno.pool);
    const r = await reservar(entorno.url, otro, {
      medicoConsultorioId: zona,
      inicio: horaCaracas(3, '14:00'),
      direccionId: dentro,
    } as never);
    expect(r.estado).toBe(404);
  });

  it('dentro de la zona, confirma, copia la dirección y aparta el margen de traslado', async () => {
    const r = await reservar(entorno.url, paciente, {
      medicoConsultorioId: zona,
      inicio: horaCaracas(3, '14:00'),
      direccionId: dentro,
    } as never);
    expect(r.estado).toBe(201);
    expect(r.cuerpo.estado).toBe('confirmada');

    const { rows } = await entorno.pool.query<{ direccion: string; referencia: string; hasta: Date }>(
      `select ci.domicilio_direccion as direccion, ci.domicilio_referencia as referencia, upper(o.intervalo) as hasta
         from cita ci join ocupacion_agenda o on o.cita_id = ci.id where ci.id = $1`,
      [r.cuerpo.id],
    );
    expect(rows[0].direccion).toBe('Calle de prueba, casa 1');
    expect(rows[0].referencia).toBe('Frente a la panadería');
    // Visita de 14:00 a 15:00 más 30 minutos de traslado.
    expect(rows[0].hasta.toISOString()).toBe(horaCaracas(3, '15:30'));

    // La hora siguiente (15:00) ya no se ofrece: chocaría con el traslado. La de 16:00 sí.
    const libres = await pedir('GET', `/consultorios-medico/${zona}/disponibilidad?desde=${fechaCaracas(3)}&dias=1`, null);
    const horas = (libres.cuerpo as { inicio: string }[]).map((t) => t.inicio);
    expect(horas).not.toContain(horaCaracas(3, '15:00'));
    expect(horas).toContain(horaCaracas(3, '16:00'));

    // Y reservarla a mano tampoco se puede.
    const otro = await crearPaciente(entorno.pool);
    const suya = await nuevaDireccion(otro, CENTRO.lat);
    const choque = await reservar(entorno.url, otro, {
      medicoConsultorioId: zona,
      inicio: horaCaracas(3, '15:00'),
      direccionId: suya,
    } as never);
    expect(choque.cuerpo.error).toBe('turno_ocupado');
  });

  it('el profesional ve la dirección en su agenda; editarla después no cambia la cita', async () => {
    await pedir('PUT', `/direcciones/${dentro}`, paciente.token, {
      nombre: 'Casa',
      direccion: 'Dirección nueva',
      referencia: 'Otra referencia',
      lat: CENTRO.lat,
      lng: CENTRO.lng,
    });
    const agenda = await pedir('GET', `/medico/agenda?desde=${fechaCaracas(3)}&dias=1`, tokenMedico);
    const cita = (agenda.cuerpo as { modalidad: string; domicilioDireccion: string | null }[]).find(
      (c) => c.modalidad === 'domicilio',
    );
    expect(cita?.domicilioDireccion).toBe('Calle de prueba, casa 1');
  });

  it('deja tiempo de traslado entre el consultorio y la visita, en los dos sentidos', async () => {
    // Esos días, además, visitas a mediodía: justo cuando acaba la mañana en el consultorio A.
    for (const dia of [6, 7]) {
      await entorno.pool.query(
        `insert into horario (medico_consultorio_id, dia_semana, inicio, fin, duracion_minutos, tipo)
         values ($1, extract(dow from $2::date), '12:00', '14:00', 60, 'automatica')`,
        [zona, fechaCaracas(dia)],
      );
    }
    const horas = async (mc: string, dia: number) => {
      const r = await pedir('GET', `/consultorios-medico/${mc}/disponibilidad?desde=${fechaCaracas(dia)}&dias=1`, null);
      return (r.cuerpo as { inicio: string }[]).map((t) => t.inicio);
    };
    const otro = await crearPaciente(entorno.pool);
    const suya = await nuevaDireccion(otro, CENTRO.lat);

    // 1) Cita en el consultorio de 11:30 a 12:00: la visita de las 12:00 no deja tiempo de llegar.
    const enConsultorio = await reservar(entorno.url, otro, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(6, '11:30') });
    expect(enConsultorio.estado).toBe(201);
    expect(await horas(zona, 6)).not.toContain(horaCaracas(6, '12:00'));
    expect(await horas(zona, 6)).toContain(horaCaracas(6, '13:00'));
    const sinTiempo = await reservar(entorno.url, paciente, {
      medicoConsultorioId: zona,
      inicio: horaCaracas(6, '12:00'),
      direccionId: dentro,
    } as never);
    expect(sinTiempo.cuerpo.error).toBe('sin_tiempo_traslado');

    // 2) Al revés: con la visita de las 12:00 reservada, la cita de 11:30 en el consultorio ya no cabe; la de 11:00 sí.
    const visita = await reservar(entorno.url, otro, { medicoConsultorioId: zona, inicio: horaCaracas(7, '12:00'), direccionId: suya } as never);
    expect(visita.estado).toBe(201);
    expect(await horas(medico.consultorioA, 7)).not.toContain(horaCaracas(7, '11:30'));
    expect(await horas(medico.consultorioA, 7)).toContain(horaCaracas(7, '11:00'));
    const tarde = await reservar(entorno.url, paciente, { medicoConsultorioId: medico.consultorioA, inicio: horaCaracas(7, '11:30') });
    expect(tarde.cuerpo.error).toBe('sin_tiempo_traslado');

    // 3) Entre dos visitas basta un margen: tras la de las 12:00 (con su traslado hasta las 13:30), la de las 14:00 sigue libre.
    expect(await horas(zona, 7)).toContain(horaCaracas(7, '14:00'));
  });

  it('no se puede mover una cita a domicilio a un consultorio', async () => {
    const r = await reservar(entorno.url, paciente, {
      medicoConsultorioId: zona,
      inicio: horaCaracas(4, '14:00'),
      direccionId: dentro,
    } as never);
    expect(r.estado).toBe(201);
    const propuesta = await pedir('POST', `/citas/${r.cuerpo.id}/proponer`, tokenMedico, {
      medicoConsultorioId: medico.consultorioA,
      inicio: horaCaracas(5, '09:00'),
    });
    expect(propuesta.estado).toBe(422);
    expect(propuesta.cuerpo.error).toBe('otra_modalidad');
  });
});

describe('directorio', () => {
  it('a domicilio, solo aparece quien llega hasta el punto buscado', async () => {
    const cerca = await pedir('GET', `/medicos?modalidad=domicilio&lat=${CENTRO.lat + 0.01}&lng=${CENTRO.lng}`, null);
    expect((cerca.cuerpo as { medicoId: string }[]).some((m) => m.medicoId === medico.id)).toBe(true);
    const lejos = await pedir('GET', `/medicos?modalidad=domicilio&lat=${CENTRO.lat + 0.12}&lng=${CENTRO.lng}`, null);
    expect((lejos.cuerpo as { medicoId: string }[]).some((m) => m.medicoId === medico.id)).toBe(false);
  });

  it('filtra por área, también junto a la zona a domicilio', async () => {
    const ids = (r: { cuerpo: unknown }) => (r.cuerpo as { medicoId: string }[]).map((m) => m.medicoId);
    // El profesional de prueba es de medicina: área «consulta».
    expect(ids(await pedir('GET', '/medicos?area=consulta', null))).toContain(medico.id);
    expect(ids(await pedir('GET', '/medicos?area=terapias', null))).not.toContain(medico.id);
    const cerca = `modalidad=domicilio&lat=${CENTRO.lat + 0.01}&lng=${CENTRO.lng}`;
    expect(ids(await pedir('GET', `/medicos?area=consulta&${cerca}`, null))).toContain(medico.id);
    expect(ids(await pedir('GET', `/medicos?area=enfermeria&${cerca}`, null))).not.toContain(medico.id);
    expect((await pedir('GET', '/medicos?area=otra', null)).estado).toBe(400);
  });

  it('la zona no sale en el mapa como si fuera un lugar', async () => {
    const mapa = await pedir('GET', '/mapa', null);
    const ids = (mapa.cuerpo.consultorios as { medicos: { medicoId: string }[]; nombre: string }[])
      .filter((c) => c.medicos.some((m) => m.medicoId === medico.id))
      .map((c) => c.nombre);
    expect(ids).not.toContain('A domicilio');
    expect(ids.length).toBeGreaterThan(0);
  });
});
