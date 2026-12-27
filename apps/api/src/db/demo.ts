/**
 * Datos FICTICIOS para probar el sistema en desarrollo: médicos, clínicas, farmacias y laboratorios
 * repartidos por varias ciudades de Venezuela.
 *
 *   npm run db:demo -w @clinic/api              carga los datos (si ya están, no hace nada)
 *   npm run db:demo -w @clinic/api -- --rehacer  los borra y los vuelve a crear
 *   npm run db:demo -w @clinic/api -- --borrar   los borra todos
 *
 * Todo lo que crea va marcado para poder borrarlo: correos @demo.clinic, direcciones públicas que
 * empiezan por «demo-», `es_prueba` y descripciones que dicen «Datos de prueba». Los nombres se generan al azar
 * combinando nombres y apellidos comunes: no corresponden a personas ni centros reales. Los teléfonos
 * se dejan vacíos para no apuntar a números de nadie.
 *
 * Solo corre contra una base local (localhost) y nunca con NODE_ENV=production.
 * Cuentas de los médicos de prueba: medico.demo1@demo.clinic … (contraseña: ejemplo-1234).
 * Cuentas de paciente, una por revisor para que nadie vea las citas ni gaste el cupo de otro:
 * paciente.demo1@demo.clinic … paciente.demo10@demo.clinic (contraseña: ejemplo-1234).
 * Administrador (revisa los registros de profesionales en /admin): admin.demo@demo.clinic.
 */
import argon2 from 'argon2';
import { Client } from 'pg';
import { cargarEntorno } from '../config';
import { resumenDemo } from './resumen-demo';

const { databaseUrl } = cargarEntorno();
const DOMINIO = '@demo.clinic';
const AVISO = 'Datos de prueba: no es real.';
const TOTAL_PACIENTES = 10;

// ---------------------------------------------------------------------------
// Azar reproducible: la misma semilla da siempre los mismos datos.
// ---------------------------------------------------------------------------
let estadoAzar = 20261204;
function azar(): number {
  estadoAzar = (estadoAzar + 0x6d2b79f5) | 0;
  let t = estadoAzar;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const entero = (min: number, max: number) => min + Math.floor(azar() * (max - min + 1));
const uno = <T>(lista: readonly T[]): T => lista[Math.floor(azar() * lista.length)];
const varios = <T>(lista: readonly T[], n: number): T[] => [...lista].sort(() => azar() - 0.5).slice(0, n);
const slug = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

// ---------------------------------------------------------------------------
// Catálogos
// ---------------------------------------------------------------------------
/** Centro aproximado de cada ciudad; los puntos se reparten a unos 2–3 km alrededor. */
const ciudades = [
  { ciudad: 'Caracas', estado: 'Distrito Capital', lat: 10.4880, lng: -66.8792, peso: 6 },
  { ciudad: 'Maracaibo', estado: 'Zulia', lat: 10.6545, lng: -71.6560, peso: 4 },
  { ciudad: 'Valencia', estado: 'Carabobo', lat: 10.1620, lng: -68.0077, peso: 4 },
  { ciudad: 'Barquisimeto', estado: 'Lara', lat: 10.0678, lng: -69.3474, peso: 3 },
  { ciudad: 'Maracay', estado: 'Aragua', lat: 10.2469, lng: -67.5958, peso: 3 },
  { ciudad: 'Mérida', estado: 'Mérida', lat: 8.5897, lng: -71.1561, peso: 2 },
  { ciudad: 'Barcelona', estado: 'Anzoátegui', lat: 10.1363, lng: -64.6862, peso: 2 },
  { ciudad: 'San Cristóbal', estado: 'Táchira', lat: 7.7669, lng: -72.2250, peso: 2 },
  { ciudad: 'Puerto Ordaz', estado: 'Bolívar', lat: 8.2960, lng: -62.7310, peso: 2 },
  { ciudad: 'Maturín', estado: 'Monagas', lat: 9.7457, lng: -63.1832, peso: 2 },
] as const;
type Ciudad = (typeof ciudades)[number];
const ciudadesPonderadas = ciudades.flatMap((c) => Array<Ciudad>(c.peso).fill(c));

const especialidades = [
  'Medicina general',
  'Pediatría',
  'Cardiología',
  'Ginecología y obstetricia',
  'Dermatología',
  'Traumatología',
  'Oftalmología',
  'Otorrinolaringología',
  'Neurología',
  'Psiquiatría',
  'Psicología',
  'Endocrinología',
  'Gastroenterología',
  'Urología',
  'Neumología',
  'Medicina interna',
  'Nutrición',
  'Odontología',
];

/**
 * Profesionales de las profesiones nuevas (propuesta v3). Sus especialidades las crea la migración
 * 0011; aquí solo se buscan por nombre.
 */
const otrasProfesiones = [
  {
    slug: 'fisioterapia',
    cuantos: 14,
    titulo: ['Fisioterapeuta', 'Fisioterapeuta'],
    servicios: ['Fisioterapia traumatológica', 'Fisioterapia deportiva', 'Fisioterapia neurológica', 'Fisioterapia respiratoria', 'Rehabilitación geriátrica'],
  },
  {
    slug: 'terapia-ocupacional',
    cuantos: 6,
    titulo: ['Terapeuta ocupacional', 'Terapeuta ocupacional'],
    servicios: ['Terapia ocupacional pediátrica', 'Integración sensorial', 'Rehabilitación de la mano', 'Terapia ocupacional geriátrica'],
  },
  {
    slug: 'enfermeria',
    cuantos: 10,
    titulo: ['Enfermero', 'Enfermera'],
    servicios: ['Curas y heridas', 'Inyecciones y vacunas', 'Cuidado del adulto mayor', 'Cuidados postoperatorios', 'Control de tensión y glucosa'],
  },
  {
    slug: 'radiologia',
    cuantos: 8,
    titulo: ['Técnico radiólogo', 'Técnica radióloga'],
    servicios: ['Rayos X portátil', 'Radiografía de tórax', 'Radiografía de huesos y articulaciones', 'Ecografía abdominal', 'Ecografía'],
  },
] as const;

const nombresHombre = ['José', 'Luis', 'Carlos', 'Juan', 'Miguel', 'Andrés', 'Rafael', 'Pedro', 'Jesús', 'Alejandro', 'Daniel', 'Ricardo', 'Fernando', 'Gabriel', 'Manuel', 'Eduardo', 'Héctor', 'Óscar'];
const nombresMujer = ['María', 'Ana', 'Carmen', 'Gabriela', 'Daniela', 'Andrea', 'Valentina', 'Mariana', 'Patricia', 'Carolina', 'Isabel', 'Laura', 'Rosa', 'Adriana', 'Fabiola', 'Yolanda', 'Elena', 'Verónica'];
const apellidos = ['González', 'Rodríguez', 'Pérez', 'Hernández', 'García', 'Martínez', 'López', 'Ramírez', 'Sánchez', 'Díaz', 'Torres', 'Rojas', 'Romero', 'Morales', 'Castillo', 'Medina', 'Vargas', 'Rivas', 'Suárez', 'Mendoza', 'Gutiérrez', 'Silva', 'Contreras', 'Briceño', 'Salazar', 'Paredes', 'Colmenares', 'Urdaneta'];

const calles = ['Av. Principal', 'Av. Bolívar', 'Av. Libertador', 'Calle Comercio', 'Av. Las Palmas', 'Calle Los Mangos', 'Av. Universidad', 'Calle Sucre', 'Av. Miranda', 'Calle Páez', 'Av. Las Américas', 'Calle El Carmen'];
const edificios = ['Torre Médica', 'Edificio Centro Salud', 'Centro Comercial Plaza', 'Edificio Los Robles', 'Torre Empresarial', 'Edificio Mirador'];
const nombresLugar = ['Los Cedros', 'Vista Serena', 'El Samán', 'Las Acacias', 'Altamira Sur', 'La Ceiba', 'Buena Vista', 'El Parque', 'San Rafael', 'Los Jabillos', 'Monte Claro', 'La Floresta', 'El Bosque', 'Las Mercedes Norte', 'Santa Rosalía', 'El Recreo'];

const horariosFarmacia = [
  'Lunes a domingo, 24 horas',
  'Lunes a sábado, 8:00 a. m. a 9:00 p. m.; domingos, 9:00 a. m. a 2:00 p. m.',
  'Lunes a viernes, 7:30 a. m. a 8:00 p. m.; sábados, 8:00 a. m. a 6:00 p. m.',
];
const horariosImagen = [
  'Lunes a viernes, 7:00 a. m. a 7:00 p. m.; sábados, 8:00 a. m. a 1:00 p. m.',
  'Lunes a sábado, 7:00 a. m. a 5:00 p. m.',
  'Lunes a domingo, 24 horas (emergencias)',
];
const horariosLaboratorio = [
  'Lunes a viernes, 6:30 a. m. a 4:00 p. m.; sábados, 7:00 a. m. a 12:00 m.',
  'Lunes a viernes, 7:00 a. m. a 5:00 p. m.',
  'Lunes a sábado, 6:00 a. m. a 2:00 p. m.',
];

function punto(c: Ciudad) {
  return { lat: c.lat + (azar() - 0.5) * 0.05, lng: c.lng + (azar() - 0.5) * 0.05 };
}
function direccion(c: Ciudad) {
  return `${uno(calles)}, ${uno(edificios)}, piso ${entero(1, 8)}, local ${entero(1, 30)}, ${c.ciudad}`;
}
function persona() {
  const mujer = azar() < 0.5;
  const nombre = uno(mujer ? nombresMujer : nombresHombre);
  const [primero, segundo] = varios(apellidos, 2);
  return { mujer, nombre: `${nombre} ${primero} ${segundo}` };
}

// ---------------------------------------------------------------------------
// Borrar
// ---------------------------------------------------------------------------
async function borrar(c: Client) {
  const medicos = `select id from usuario where correo like '%${DOMINIO}'`;
  const consultorios = `
    select consultorio_id from medico_consultorio where medico_id in (${medicos})
    union select co.id from consultorio co join clinica cl on cl.id = co.clinica_id where cl.slug like 'demo-%'`;
  // Citas con un médico de prueba o pedidas por un paciente de prueba.
  const citas = `select id from cita where medico_id in (${medicos}) or paciente_id in (${medicos})`;
  await c.query(`create temp table demo_consultorio on commit drop as ${consultorios}`);
  await c.query(`create temp table demo_cita on commit drop as ${citas}`);
  await c.query(`delete from aviso where cita_id in (select id from demo_cita)`);
  await c.query(`delete from cambio_cita where cita_id in (select id from demo_cita)`);
  await c.query(`delete from ocupacion_agenda where cita_id in (select id from demo_cita)`);
  await c.query(`delete from cita where id in (select id from demo_cita)`);
  await c.query(`delete from bloqueo where medico_id in (${medicos})`);
  await c.query(`delete from pago where medico_id in (${medicos})`);
  await c.query(`delete from medico_consultorio where medico_id in (${medicos})`);
  await c.query(`delete from consultorio where id in (select consultorio_id from demo_consultorio)
                   and not exists (select 1 from medico_consultorio mc where mc.consultorio_id = consultorio.id)`);
  await c.query(`delete from clinica where slug like 'demo-%'`);
  const est = await c.query(`delete from establecimiento where slug like 'demo-%'`);
  // Lo que el administrador de prueba revisó queda sin revisor, no sin borrar.
  await c.query(`update medico set revisado_por = null where revisado_por in (select id from usuario where correo like '%${DOMINIO}')`);
  const usu = await c.query(`delete from usuario where correo like '%${DOMINIO}'`);
  return { usuarios: usu.rowCount ?? 0, establecimientos: est.rowCount ?? 0 };
}

// ---------------------------------------------------------------------------
// Pacientes de prueba (uno por revisor)
// ---------------------------------------------------------------------------
/** Crea las cuentas de paciente que falten. Se puede repetir sin duplicar nada. */
async function asegurarPacientes(c: Client): Promise<number> {
  const clave = await argon2.hash('ejemplo-1234', { type: argon2.argon2id });
  let nuevos = 0;
  for (let i = 1; i <= TOTAL_PACIENTES; i++) {
    const { rows } = await c.query<{ id: string }>(
      `insert into usuario (rol, nombre, correo, clave_hash) values ('paciente', $1, $2, $3)
       on conflict do nothing returning id`,
      [`Paciente de prueba ${i}`, `paciente.demo${i}${DOMINIO}`, clave],
    );
    if (rows[0]) {
      await c.query(`insert into paciente (usuario_id) values ($1)`, [rows[0].id]);
      nuevos++;
    }
  }
  // Cuenta del equipo de Sanu para revisar registros de profesionales en /admin.
  await c.query(
    `insert into usuario (rol, nombre, correo, clave_hash) values ('admin', 'Equipo Sanu (prueba)', $1, $2) on conflict do nothing`,
    [`admin.demo${DOMINIO}`, clave],
  );
  return nuevos;
}

// ---------------------------------------------------------------------------
// Crear
// ---------------------------------------------------------------------------
async function crear(c: Client) {
  const clave = await argon2.hash('ejemplo-1234', { type: argon2.argon2id });

  const idsEspecialidad: Record<string, string> = {};
  for (const nombre of especialidades) {
    const { rows } = await c.query<{ id: string }>(
      `insert into especialidad (nombre) values ($1) on conflict (nombre) do update set nombre = excluded.nombre returning id`,
      [nombre],
    );
    idsEspecialidad[nombre] = rows[0].id;
  }

  const nuevoConsultorio = async (nombre: string, ciudad: Ciudad, clinicaId: string | null) => {
    const p = punto(ciudad);
    const { rows } = await c.query<{ id: string }>(
      `insert into consultorio (nombre, direccion, estado_region, ciudad, ubicacion, clinica_id)
       values ($1, $2, $3, $4, st_makepoint($5, $6)::geography, $7) returning id`,
      [nombre, direccion(ciudad), ciudad.estado, ciudad.ciudad, p.lng, p.lat, clinicaId],
    );
    return rows[0].id;
  };

  // Clínicas, con una a tres sedes cada una.
  const sedes: { id: string; ciudad: Ciudad }[] = [];
  const usados = new Set<string>();
  let clinicas = 0;
  for (const ciudad of ciudades) {
    const cuantas = Math.max(1, Math.round(ciudad.peso / 1.5));
    for (let i = 0; i < cuantas; i++) {
      let nombre = '';
      do nombre = `${uno(['Clínica', 'Centro Médico', 'Policlínica', 'Unidad Médica'])} ${uno(nombresLugar)}`;
      while (usados.has(nombre));
      usados.add(nombre);
      const pendiente = clinicas % 11 === 10; // unas pocas sin aprobar: no deben verse en el directorio
      const { rows } = await c.query<{ id: string }>(
        `insert into clinica (slug, nombre, descripcion, estado, es_prueba) values ($1, $2, $3, $4, true) returning id`,
        [`demo-${slug(nombre)}`, nombre, `Centro con varias especialidades en ${ciudad.ciudad}. ${AVISO}`, pendiente ? 'pendiente' : 'aprobado'],
      );
      clinicas++;
      const nSedes = entero(1, 3);
      for (let s = 0; s < nSedes; s++) {
        const sedeCiudad = s === 0 || azar() < 0.7 ? ciudad : uno(ciudades);
        const id = await nuevoConsultorio(nSedes === 1 ? nombre : `${nombre} · Sede ${s + 1}`, sedeCiudad, rows[0].id);
        if (!pendiente) sedes.push({ id, ciudad: sedeCiudad });
      }
    }
  }

  // Profesiones (las crea la migración 0011) y servicios de las profesiones nuevas.
  const idsProfesion: Record<string, string> = {};
  for (const r of (await c.query<{ id: string; slug: string }>(`select id, slug from profesion`)).rows) idsProfesion[r.slug] = r.id;
  for (const r of (
    await c.query<{ id: string; nombre: string }>(
      `select id, nombre from especialidad where nombre = any($1)`,
      [otrasProfesiones.flatMap((o) => [...o.servicios])],
    )
  ).rows) {
    idsEspecialidad[r.nombre] = r.id;
  }
  const otroProfesional = (i: number) => {
    let n = i - TOTAL_MEDICOS;
    for (const o of otrasProfesiones) {
      if (n <= o.cuantos) return o;
      n -= o.cuantos;
    }
    return null;
  };

  // Médicos y, detrás, el resto de profesionales.
  const TOTAL_MEDICOS = 150;
  const TOTAL_PROFESIONALES = TOTAL_MEDICOS + otrasProfesiones.reduce((t, o) => t + o.cuantos, 0);
  let consultoriosPropios = 0;
  for (let i = 1; i <= TOTAL_PROFESIONALES; i++) {
    const { mujer, nombre } = persona();
    const grupo = i > TOTAL_MEDICOS ? otroProfesional(i) : null;
    const catalogo: readonly string[] = grupo ? grupo.servicios : especialidades;
    const especialidad = grupo ? uno(catalogo) : i <= 30 ? 'Medicina general' : uno(especialidades);
    const otra = azar() < 0.2 ? uno(catalogo.filter((e) => e !== especialidad)) : null;
    const estado = i % 25 === 0 ? 'pendiente' : 'aprobado'; // en revisión
    const vencido = i % 30 === 7; // con la suscripción vencida: tampoco deben verse
    const profesion = grupo
      ? grupo.titulo[mujer ? 1 : 0]
      : especialidad === 'Psicología'
        ? mujer ? 'Psicóloga' : 'Psicólogo'
        : especialidad === 'Odontología'
          ? mujer ? 'Odontóloga' : 'Odontólogo'
          : mujer ? 'Médica' : 'Médico';
    const profesionSlug = grupo ? grupo.slug : especialidad === 'Psicología' ? 'psicologia' : especialidad === 'Odontología' ? 'odontologia' : 'medicina';

    const { rows } = await c.query<{ id: string }>(
      `insert into usuario (rol, nombre, correo, clave_hash) values ('medico', $1, $2, $3) returning id`,
      [nombre, `medico.demo${i}${DOMINIO}`, clave],
    );
    const id = rows[0].id;
    const resumen = resumenDemo(especialidad, i, profesion);
    await c.query(
      `insert into medico (usuario_id, estado, profesion, profesion_id, presentacion, habilidades, idiomas, formacion, ejerce_desde)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        id,
        estado,
        profesion,
        idsProfesion[profesionSlug],
        `${grupo ? 'Atención' : 'Consulta'} de ${especialidad.toLowerCase()} para pacientes de todas las edades. Perfil de prueba: no es una persona real.`,
        resumen.habilidades,
        resumen.idiomas,
        JSON.stringify(resumen.formacion),
        resumen.ejerceDesde,
      ],
    );
    for (const e of otra ? [especialidad, otra] : [especialidad]) {
      await c.query(`insert into medico_especialidad (medico_id, especialidad_id) values ($1, $2)`, [id, idsEspecialidad[e]]);
    }
    await c.query(
      `insert into pago (medico_id, concepto, monto, moneda, metodo, referencia, fecha_pago, periodo_desde, periodo_hasta)
       values ($1, 'suscripcion', 1, 'USD', 'otro', 'DEMO', current_date - $2::int, current_date - $2::int, current_date - $2::int + 90)`,
      [id, vencido ? 120 : 10],
    );

    // Uno o dos consultorios: a veces en una sede de clínica, a veces propio. La mayoría de los
    // enfermeros atienden solo a domicilio (propuesta v3, sección 5): sin consultorio.
    const lugares: string[] = [];
    const ciudad = uno(ciudadesPonderadas);
    const soloDomicilio = grupo?.slug === 'enfermeria' && azar() < 0.8;
    const nLugares = soloDomicilio ? 0 : azar() < 0.3 ? 2 : 1;
    for (let l = 0; l < nLugares; l++) {
      const enClinica = sedes.length > 0 && azar() < 0.55;
      if (enClinica) {
        const cercanas = sedes.filter((s) => s.ciudad.ciudad === ciudad.ciudad);
        const sede = uno(cercanas.length ? cercanas : sedes);
        if (!lugares.includes(sede.id)) lugares.push(sede.id);
      } else {
        consultoriosPropios++;
        const tratamiento = profesionSlug === 'medicina' || profesionSlug === 'odontologia' ? (mujer ? 'Dra.' : 'Dr.') : 'Lic.';
        lugares.push(await nuevoConsultorio(`Consultorio ${tratamiento} ${nombre.split(' ')[1]}`, ciudad, null));
      }
    }

    const duracion = uno([20, 30, 30, 40]);
    const dias = azar() < 0.6 ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6];
    for (const [l, consultorioId] of lugares.entries()) {
      const precio = azar() < 0.65 ? entero(3, 16) * 5 : null;
      const mc = await c.query<{ id: string }>(
        `insert into medico_consultorio (medico_id, consultorio_id, precio_consulta_usd) values ($1, $2, $3) returning id`,
        [id, consultorioId, precio],
      );
      // Con dos consultorios: mañanas en uno y tardes en el otro, para no solapar. Solo horas automáticas (beta).
      const [inicio, fin] = nLugares === 1 ? uno([['08:00', '12:00'], ['13:00', '17:00'], ['08:00', '16:00']]) : l === 0 ? ['08:00', '12:00'] : ['14:00', '18:00'];
      const misDias = nLugares === 2 && l === 1 ? varios(dias, 3).sort() : dias;
      for (const dia of misDias) {
        await c.query(
          `insert into horario (medico_consultorio_id, dia_semana, inicio, fin, duracion_minutos, tipo) values ($1, $2, $3, $4, $5, 'automatica')`,
          [mc.rows[0].id, dia, inicio, fin, duracion],
        );
      }
    }

    // A domicilio: todos los enfermeros sin consultorio y algunos de los demás profesionales nuevos,
    // estos al final de la tarde, cuando ya cerraron el consultorio. 30 minutos de traslado.
    if (grupo && (soloDomicilio || azar() < 0.6)) {
      const radio = uno([5, 10, 15]);
      const centro = punto(ciudad);
      const zona = await c.query<{ id: string }>(
        `insert into consultorio (nombre, direccion, estado_region, ciudad, ubicacion, modalidad, radio_km)
         values ('A domicilio', $1, $2, $3, st_makepoint($4, $5)::geography, 'domicilio', $6) returning id`,
        [`A domicilio en ${ciudad.ciudad}, hasta ${radio} km`, ciudad.estado, ciudad.ciudad, centro.lng, centro.lat, radio],
      );
      const mc = await c.query<{ id: string }>(
        `insert into medico_consultorio (medico_id, consultorio_id, precio_consulta_usd, margen_minutos) values ($1, $2, $3, 30) returning id`,
        [id, zona.rows[0].id, entero(4, 10) * 5],
      );
      const bloques = soloDomicilio ? [['08:00', '12:00'], ['14:00', '18:00']] : [['18:00', '20:00']];
      for (const dia of soloDomicilio ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5]) {
        for (const [inicio, fin] of bloques) {
          await c.query(
            `insert into horario (medico_consultorio_id, dia_semana, inicio, fin, duracion_minutos, tipo) values ($1, $2, $3, $4, 60, 'automatica')`,
            [mc.rows[0].id, dia, inicio, fin],
          );
        }
      }
    }
  }

  // Farmacias y laboratorios.
  const establecimientos = async (tipo: 'farmacia' | 'laboratorio' | 'imagen', total: number) => {
    const usadosTipo = new Set<string>();
    for (let i = 0; i < total; i++) {
      const ciudad = uno(ciudadesPonderadas);
      let nombre = '';
      do
        nombre =
          tipo === 'farmacia'
            ? `${uno(['Farmacia', 'Farmacia', 'Botica'])} ${uno(nombresLugar)}`
            : tipo === 'imagen'
              ? `${uno(['Centro de Imagen', 'Radiología', 'Centro de Rayos X', 'Unidad de Ecografía'])} ${uno(nombresLugar)}`
              : `${uno(['Laboratorio Clínico', 'Laboratorio', 'Centro de Diagnóstico'])} ${uno(nombresLugar)}`;
      while (usadosTipo.has(`${nombre}-${ciudad.ciudad}`));
      usadosTipo.add(`${nombre}-${ciudad.ciudad}`);
      const p = punto(ciudad);
      await c.query(
        `insert into establecimiento (tipo, slug, nombre, descripcion, horario, direccion, estado_region, ciudad, ubicacion, estado, es_prueba)
         values ($1, $2, $3, $4, $5, $6, $7, $8, st_makepoint($9, $10)::geography, $11, true)`,
        [
          tipo,
          `demo-${slug(`${nombre}-${ciudad.ciudad}`)}`,
          nombre,
          tipo === 'farmacia'
            ? `Medicamentos, artículos de cuidado personal y atención farmacéutica. ${AVISO}`
            : tipo === 'imagen'
              ? `Rayos X, ecografías y tomografías, con informe del radiólogo. ${AVISO}`
              : `Análisis de sangre, orina y otras pruebas. ${AVISO}`,
          uno(tipo === 'farmacia' ? horariosFarmacia : tipo === 'imagen' ? horariosImagen : horariosLaboratorio),
          direccion(ciudad),
          ciudad.estado,
          ciudad.ciudad,
          p.lng,
          p.lat,
          i % 15 === 14 ? 'pendiente' : 'aprobado',
        ],
      );
    }
  };
  await establecimientos('farmacia', 60);
  await establecimientos('laboratorio', 30);
  await establecimientos('imagen', 20);

  return { medicos: TOTAL_PROFESIONALES, clinicas, sedes: sedes.length, consultoriosPropios };
}

async function principal() {
  if (process.env.NODE_ENV === 'production') throw new Error('Los datos de prueba no se cargan en producción.');
  const host = new URL(databaseUrl).hostname;
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw new Error(`Los datos de prueba solo se cargan en una base local (la configurada está en ${host}).`);
  }
  const modo = process.argv.includes('--borrar') ? 'borrar' : process.argv.includes('--rehacer') ? 'rehacer' : 'cargar';

  const c = new Client({ connectionString: databaseUrl });
  await c.connect();
  try {
    await c.query('begin');
    const ya = (await c.query(`select 1 from usuario where correo like '%${DOMINIO}' limit 1`)).rowCount;
    if (modo === 'cargar' && ya) {
      // Bases cargadas antes de que existieran las cuentas de paciente: se añaden las que falten.
      const nuevos = await asegurarPacientes(c);
      await c.query('commit');
      console.log(
        `Los datos de prueba ya están cargados${nuevos ? `; añadidas ${nuevos} cuentas de paciente` : ''}. ` +
          'Usa --rehacer para volver a crearlos o --borrar para quitarlos.',
      );
      return;
    }
    if (modo !== 'cargar') {
      const r = await borrar(c);
      console.log(`Borrados: ${r.usuarios} cuentas de prueba (médicos y pacientes) y ${r.establecimientos} farmacias, laboratorios y centros de imagen.`);
    }
    if (modo !== 'borrar') {
      const r = await crear(c);
      await asegurarPacientes(c);
      console.log(
        `Datos de prueba cargados: ${r.medicos} profesionales de salud (algunos en revisión o con la suscripción vencida), ${r.clinicas} clínicas con ${r.sedes} sedes visibles, ` +
          `${r.consultoriosPropios} consultorios propios, 60 farmacias, 30 laboratorios y 20 centros de imagen (algunos sin aprobar), en ${ciudades.length} ciudades, ` +
          `y ${TOTAL_PACIENTES} cuentas de paciente (paciente.demo1${DOMINIO} … paciente.demo${TOTAL_PACIENTES}${DOMINIO}).`,
      );
    }
    await c.query('commit');
  } catch (error) {
    await c.query('rollback');
    throw error;
  } finally {
    await c.end();
  }
}

principal().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
