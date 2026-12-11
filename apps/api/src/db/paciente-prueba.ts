/**
 * Crea un paciente de PRUEBA con historia: citas en todos los estados y avisos sin leer, para probar la
 * web a mano. Todo pasa por la API (reservas, respuestas del médico, cancelaciones), así que los avisos
 * salen igual que en la realidad; solo las citas ya pasadas se escriben directo en la base.
 *
 *   npm run db:paciente-prueba -w @clinic/api                  usa la API con citas flexibles en :3001
 *   npm run db:paciente-prueba -w @clinic/api -- --api=URL     otra API (necesita CITAS_FLEXIBLES=activas)
 *
 * Necesita los datos de prueba (`npm run db:demo`) y una API levantada con las citas flexibles activas
 * (la configuración «api-flexibles» de .claude/launch.json). Si el paciente ya existe, lo borra y lo
 * vuelve a crear. Queda marcado como los demás datos de prueba (@demo.clinic): `db:demo -- --borrar`
 * también lo quita.
 *
 * Cuenta: paciente.prueba@demo.clinic, contraseña ejemplo-1234 (la misma de los demás datos de prueba).
 *
 * Para tener solicitudes que el médico acepta, declina o cambia, añade a medico.demo1 un horario de
 * tarde (14:00–18:00, de lunes a sábado) con horas que confirma el médico.
 */
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { cargarEntorno } from '../config';

const { databaseUrl } = cargarEntorno();
const CORREO = 'paciente.prueba@demo.clinic';
const CLAVE = 'ejemplo-1234';
const API = (process.argv.find((a) => a.startsWith('--api='))?.slice(6) ?? 'http://localhost:3001').replace(/\/$/, '');

interface Hora {
  inicio: string;
  tipo: 'automatica' | 'flexible';
}

async function llamar<T>(metodo: string, ruta: string, token?: string, cuerpo?: unknown): Promise<T> {
  const r = await fetch(`${API}${ruta}`, {
    method: metodo,
    headers: {
      ...(cuerpo === undefined ? {} : { 'content-type': 'application/json' }),
      'idempotency-key': randomUUID(),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${metodo} ${ruta} → ${r.status}: ${texto}`);
  return (texto ? JSON.parse(texto) : undefined) as T;
}

const entrar = async (correo: string) =>
  (await llamar<{ token: string }>('POST', '/auth/sesion', undefined, { correo, clave: CLAVE })).token;

/** Horas libres de un consultorio desde mañana, del tipo pedido. */
async function horas(mcId: string, tipo: Hora['tipo']): Promise<Hora[]> {
  const manana = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const lista = await llamar<Hora[]>('GET', `/consultorios-medico/${mcId}/disponibilidad?desde=${manana}&dias=10`);
  return lista.filter((h) => h.tipo === tipo);
}

async function main() {
  const host = new URL(databaseUrl).hostname;
  if (!['localhost', '127.0.0.1', '::1'].includes(host) || process.env.NODE_ENV === 'production') {
    throw new Error('Este script solo corre contra una base local.');
  }
  const c = new Client({ connectionString: databaseUrl });
  await c.connect();
  try {
    // Médicos de prueba y su primer consultorio.
    const { rows: medicos } = await c.query<{ correo: string; medicoId: string; mcId: string }>(
      `select distinct on (u.correo) u.correo, u.id as "medicoId", mc.id as "mcId"
         from usuario u join medico_consultorio mc on mc.medico_id = u.id and mc.activo
        where u.correo in ('medico.demo1@demo.clinic', 'medico.demo2@demo.clinic', 'medico.demo3@demo.clinic',
                           'medico.demo4@demo.clinic', 'medico.demo5@demo.clinic')
        order by u.correo, mc.id`,
    );
    const m = Object.fromEntries(medicos.map((x) => [x.correo.split('@')[0], x]));
    if (!m['medico.demo1'] || !m['medico.demo5']) throw new Error('Faltan los datos de prueba: corre antes npm run db:demo.');

    // Horario de tarde con horas flexibles para medico.demo1 (una sola vez).
    const flex = await c.query(`select 1 from horario where medico_consultorio_id = $1 and tipo = 'flexible'`, [
      m['medico.demo1'].mcId,
    ]);
    if (flex.rowCount === 0) {
      for (let dia = 1; dia <= 6; dia++) {
        await c.query(
          `insert into horario (medico_consultorio_id, dia_semana, inicio, fin, duracion_minutos, tipo)
           values ($1, $2, '14:00', '18:00', 30, 'flexible')`,
          [m['medico.demo1'].mcId, dia],
        );
      }
    }

    // El paciente, de cero.
    const citasPrevias = `select ci.id from cita ci join usuario u on u.id = ci.paciente_id where u.correo = $1`;
    await c.query(`delete from aviso where cita_id in (${citasPrevias})`, [CORREO]);
    await c.query(`delete from cambio_cita where cita_id in (${citasPrevias})`, [CORREO]);
    await c.query(`delete from ocupacion_agenda where cita_id in (${citasPrevias})`, [CORREO]);
    await c.query(`delete from cita where id in (${citasPrevias})`, [CORREO]);
    await c.query(`delete from usuario where correo = $1`, [CORREO]);
    const { token: paciente, usuario } = await llamar<{ token: string; usuario: { id: string } }>(
      'POST',
      '/auth/registro',
      undefined,
      { nombre: 'Daniela Prueba Rojas', correo: CORREO, telefono: '+58 412 000 0000', clave: CLAVE },
    );
    const reservar = (mcId: string, inicio: string, motivo: string) =>
      llamar<{ id: string }>('POST', '/citas', paciente, { medicoConsultorioId: mcId, inicio, motivoConsulta: motivo });

    // 1. Reservó y luego canceló ella misma.
    const [h1] = await horas(m['medico.demo3'].mcId, 'automatica');
    const c1 = await reservar(m['medico.demo3'].mcId, h1.inicio, 'Control de rutina');
    await llamar('POST', `/citas/${c1.id}/cancelar`, paciente, { motivo: 'Me surgió un viaje.' });

    // 2. Reservó y el médico canceló.
    const [h2] = await horas(m['medico.demo2'].mcId, 'automatica');
    const c2 = await reservar(m['medico.demo2'].mcId, h2.inicio, 'Dolor de garganta');
    await llamar('POST', `/citas/${c2.id}/cancelar-medico`, await entrar('medico.demo2@demo.clinic'), {
      motivo: 'Tengo una emergencia en la clínica ese día. Disculpa las molestias.',
    });

    // 3. Pidió una hora flexible y el médico la declinó.
    const medico1 = await entrar('medico.demo1@demo.clinic');
    const flexibles = await horas(m['medico.demo1'].mcId, 'flexible');
    if (flexibles.length < 3) throw new Error('No hay horas flexibles: ¿la API tiene CITAS_FLEXIBLES=activas?');
    const c3 = await reservar(m['medico.demo1'].mcId, flexibles[0].inicio, 'Revisión de exámenes');
    await llamar('POST', `/citas/${c3.id}/declinar`, medico1, { motivo: 'Ese día no tengo hueco.' });

    // 4. Pidió otra flexible y el médico la aceptó (confirmada).
    const c4 = await reservar(m['medico.demo1'].mcId, flexibles[1].inicio, 'Seguimiento de tensión arterial');
    await llamar('POST', `/citas/${c4.id}/aceptar`, medico1);

    // 5. Pidió otra y el médico propone otra hora (le toca responder a ella).
    const c5 = await reservar(m['medico.demo1'].mcId, flexibles[2].inicio, 'Dolor de cabeza frecuente');
    const libres = await llamar<{ medicoConsultorioId: string; inicio: string }[]>(
      'GET',
      `/medico/horas-libres?desde=${new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10)}&dias=7`,
      medico1,
    );
    const propuesta = libres.find((l) => l.inicio !== flexibles[2].inicio && l.inicio !== flexibles[1].inicio);
    if (!propuesta) throw new Error('El médico no tiene horas libres para proponer.');
    await llamar('POST', `/citas/${c5.id}/proponer`, medico1, {
      medicoConsultorioId: propuesta.medicoConsultorioId,
      inicio: propuesta.inicio,
      motivo: 'A esa hora estoy en quirófano; ¿te sirve esta?',
    });

    // 6. Una reserva inmediata confirmada (tercera cita activa: el cupo es 3).
    const [h6] = await horas(m['medico.demo4'].mcId, 'automatica');
    await reservar(m['medico.demo4'].mcId, h6.inicio, 'Chequeo anual');

    // 7. Historial: dos citas pasadas, una atendida y otra a la que no fue.
    const pasadas: [string, number, string, string][] = [
      [m['medico.demo5'].medicoId, 20, 'atendida', 'Consulta por alergia'],
      [m['medico.demo3'].medicoId, 9, 'no_asistio', 'Control de colesterol'],
    ];
    for (const [medicoId, diasAtras, estado, motivo] of pasadas) {
      const mc = medicos.find((x) => x.medicoId === medicoId)!.mcId;
      await c.query(
        `insert into cita (paciente_id, medico_id, medico_consultorio_id, inicio, fin, tipo, estado, motivo_consulta)
         values ($1, $2, $3, date_trunc('day', now()) - make_interval(days => $4) + interval '13 hours',
                 date_trunc('day', now()) - make_interval(days => $4) + interval '13 hours 30 minutes',
                 'automatica', $5, $6)`,
        [usuario.id, medicoId, mc, diasAtras, estado, motivo],
      );
    }

    // 8. Mensajes: se envían por la API (quedan cifrados) y luego se les pone fecha en el pasado.
    const medico5 = await entrar('medico.demo5@demo.clinic');
    const charlas: { medicoId: string; tokenMedico: string; mensajes: [de: 'yo' | 'medico', horasAtras: number, texto: string][] }[] = [
      {
        medicoId: m['medico.demo1'].medicoId,
        tokenMedico: medico1,
        mensajes: [
          ['yo', 26, 'Buenas tardes, doctor. Esta semana me tomé la tensión en la mañana: 128/82, 126/80 y 131/83.'],
          ['medico', 25, 'Buenas tardes, Daniela. Va en la dirección que queremos. Siga anotándola cada mañana.'],
          ['yo', 3, '¿Llevo el tensiómetro a la consulta para compararlo con el suyo?'],
          ['medico', 1, 'Sí, tráigalo, así lo revisamos juntos. Y siga con la pastilla como siempre, con agua.'],
        ],
      },
      {
        medicoId: m['medico.demo5'].medicoId,
        tokenMedico: medico5,
        mensajes: [
          ['yo', 19 * 24, 'Doctor, empecé el antialérgico ayer. ¿Es normal que me dé un poco de sueño?'],
          ['medico', 19 * 24 - 2, 'Sí, es un efecto frecuente los primeros días. Tómelo en la noche y debería mejorar.'],
          ['yo', 19 * 24 - 3, '¡Perfecto, muchas gracias!'],
        ],
      },
    ];
    for (const charla of charlas) {
      const enviados: { id: string; horasAtras: number; autor: 'yo' | 'medico' }[] = [];
      for (const [de, horasAtras, texto] of charla.mensajes) {
        const id = randomUUID();
        const [token, a] = de === 'yo' ? [paciente, charla.medicoId] : [charla.tokenMedico, usuario.id];
        await llamar('POST', `/conversaciones/${a}/mensajes`, token, { id, texto });
        enviados.push({ id, horasAtras, autor: de });
      }
      for (const e of enviados) {
        await c.query(`update mensaje set creado_en = now() - make_interval(hours => $2) where id = $1`, [e.id, e.horasAtras]);
      }
      // La paciente leyó hasta su último mensaje; el médico, todo.
      const ultimoMio = Math.min(...enviados.filter((e) => e.autor === 'yo').map((e) => e.horasAtras));
      await c.query(
        `update conversacion
            set ultimo_mensaje_en = (select max(creado_en) from mensaje where conversacion_id = conversacion.id),
                leido_paciente_en = now() - make_interval(hours => $3),
                leido_medico_en = now(),
                creada_en = now() - make_interval(hours => $4)
          where paciente_id = $1 and medico_id = $2`,
        [usuario.id, charla.medicoId, ultimoMio, Math.max(...enviados.map((e) => e.horasAtras))],
      );
    }
    // El médico de la consulta por alergia cerró la conversación: ella ya no puede escribirle sin otra cita.
    await llamar('POST', `/conversaciones/${usuario.id}/cerrar`, medico5);

    // Los dos avisos más antiguos, como ya leídos; el resto queda sin leer.
    await c.query(
      `update aviso set leido_en = now() where id in (
         select id from aviso where usuario_id = $1 order by creado_en asc limit 2)`,
      [usuario.id],
    );

    const { rows: resumen } = await c.query<{ estado: string; n: number }>(
      `select estado, count(*)::int as n from cita where paciente_id = $1 group by estado order by estado`,
      [usuario.id],
    );
    const { rows: avisos } = await c.query<{ total: number; sin_leer: number }>(
      `select count(*)::int as total, count(*) filter (where leido_en is null)::int as sin_leer from aviso where usuario_id = $1`,
      [usuario.id],
    );
    console.log(`Paciente creado: ${CORREO} (contraseña ${CLAVE})`);
    console.log('Citas:', resumen.map((r) => `${r.estado} ${r.n}`).join(', '));
    console.log(`Avisos: ${avisos[0].total} (${avisos[0].sin_leer} sin leer)`);
    const { rows: charlasHechas } = await c.query<{ n: number; mensajes: number }>(
      `select count(distinct cv.id)::int as n, count(m.id)::int as mensajes
         from conversacion cv join mensaje m on m.conversacion_id = cv.id where cv.paciente_id = $1`,
      [usuario.id],
    );
    console.log(`Conversaciones: ${charlasHechas[0].n} (${charlasHechas[0].mensajes} mensajes, 1 sin leer, 1 cerrada por el médico)`);
  } finally {
    await c.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
