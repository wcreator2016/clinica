/**
 * Esquema de la base de datos (modelo de datos v7, docs/proyecto.md sección 6 y 10).
 *
 * Lo que Drizzle no sabe expresar (restricciones de exclusión, Row Level Security,
 * comprobaciones con rangos) está en la migración SQL escrita a mano
 * `drizzle/0001_reglas.sql`.
 */
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  customType,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/** Rango de fechas y horas con zona horaria de PostgreSQL, en texto: `[inicio,fin)`. */
const tstzrange = customType<{ data: string }>({
  dataType() {
    return 'tstzrange';
  },
});

/** Punto geográfico de PostGIS (longitud, latitud en WGS 84). */
const geographyPoint = customType<{ data: string }>({
  dataType() {
    return 'geography(Point,4326)';
  },
});

const ahora = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const id = () => uuid().primaryKey().defaultRandom();

// ---------------------------------------------------------------------------
// Tipos enumerados: los estados no admiten texto libre (10.5).
// ---------------------------------------------------------------------------
export const rolUsuario = pgEnum('rol_usuario', ['paciente', 'medico', 'admin', 'negocio']);
export const proveedorAcceso = pgEnum('proveedor_acceso', ['google', 'facebook']);
export const estadoMedico = pgEnum('estado_medico', ['pendiente', 'aprobado', 'rechazado', 'suspendido']);
export const tipoHora = pgEnum('tipo_hora', ['automatica', 'flexible']);
export const estadoCita = pgEnum('estado_cita', [
  'pendiente',
  'confirmada',
  'cambio_propuesto',
  'rechazada',
  'vencida',
  'cancelada',
  'atendida',
  'no_asistio',
]);
export const actor = pgEnum('actor', ['paciente', 'medico', 'sistema']);
export const estadoCambio = pgEnum('estado_cambio', ['pendiente', 'aceptado', 'rechazado', 'vencido', 'retirado']);
export const estadoNota = pgEnum('estado_nota', ['borrador', 'firmada']);
export const estadoAdjunto = pgEnum('estado_adjunto', ['subiendo', 'listo', 'fallido']);
export const tipoAcceso = pgEnum('tipo_acceso', ['resumen_paciente', 'nota', 'adjunto']);
export const resultadoAcceso = pgEnum('resultado_acceso', ['permitido', 'denegado']);
export const tipoAviso = pgEnum('tipo_aviso', ['cita', 'cuenta_medico', 'suscripcion', 'servicio', 'equipo', 'sede']);
export const destinoAviso = pgEnum('destino_aviso', ['cita', 'perfil', 'suscripcion', 'servicio', 'equipo', 'horarios']);
export const canalAviso = pgEnum('canal_aviso', ['app', 'correo']);
export const estadoEnvio = pgEnum('estado_envio', ['pendiente', 'enviando', 'enviado', 'fallido', 'descartado']);
export const plataforma = pgEnum('plataforma', ['android', 'ios', 'web']);
export const conceptoPago = pgEnum('concepto_pago', ['suscripcion', 'anticipo']);
export const moneda = pgEnum('moneda', ['VES', 'USD']);
export const metodoPago = pgEnum('metodo_pago', ['pago_movil', 'transferencia', 'zelle', 'efectivo', 'otro']);
export const origenPago = pgEnum('origen_pago', ['manual', 'pasarela']);
/** Alta de clínicas, farmacias y laboratorios: igual que la de médicos. */
export const estadoAlta = pgEnum('estado_alta', ['pendiente', 'aprobado', 'rechazado', 'suspendido']);
/** `imagen`: centros de radiología e imagen (rayos X, ecografía, tomografía…). */
export const tipoEstablecimiento = pgEnum('tipo_establecimiento', ['farmacia', 'laboratorio', 'imagen']);
/** Áreas en que se agrupan las profesiones (docs/propuesta-v3-servicios.md, sección 3). */
/** Dónde se atiende: en un consultorio o en casa del paciente (propuesta v3, sección 5). */
export const modalidad = pgEnum('modalidad', ['consultorio', 'domicilio']);
export const areaSalud = pgEnum('area_salud', ['consulta', 'terapias', 'enfermeria', 'diagnostico', 'traslados', 'biomedica']);

// ---------------------------------------------------------------------------
// Cuentas
// ---------------------------------------------------------------------------
export const usuario = pgTable(
  'usuario',
  {
    id: id(),
    rol: rolUsuario().notNull(),
    nombre: text().notNull(),
    correo: text().notNull(),
    telefono: text(),
    /** Nula si la cuenta solo entra con Google o Facebook. */
    claveHash: text(),
    /** Nombre del archivo de su foto en el almacén (JPEG sin metadatos). La del médico sale en el directorio. */
    foto: text(),
    /** Si recibe por correo los avisos importantes (citas y cuenta). Lo cambia en su perfil. */
    avisosCorreo: boolean().notNull().default(true),
    /** Cuenta de prueba. La marca un disparador según el correo (migración 0024); ver `comun/pruebas.ts`. */
    esPrueba: boolean().notNull().default(false),
    creadoEn: ahora(),
  },
  (t) => [uniqueIndex('usuario_correo_unico').on(sql`lower(${t.correo})`)],
);

export const motivoEnlaceClave = pgEnum('motivo_enlace_clave', ['recuperar', 'invitacion']);

/**
 * Enlaces de un solo uso para elegir contraseña: «olvidé mi contraseña» o la invitación a una cuenta
 * creada por el equipo. Solo se guarda el hash del token; el token viaja en el enlace.
 */
export const enlaceClave = pgTable(
  'enlace_clave',
  {
    id: id(),
    usuarioId: uuid().notNull().references(() => usuario.id, { onDelete: 'cascade' }),
    tokenHash: text().notNull().unique(),
    motivo: motivoEnlaceClave().notNull(),
    creadoEn: ahora(),
    expiraEn: timestamp({ withTimezone: true }).notNull(),
    usadoEn: timestamp({ withTimezone: true }),
  },
  (t) => [index('enlace_clave_usuario').on(t.usuarioId)],
);

/** Cuentas de Google o Facebook enlazadas a un usuario (`sujeto` es el id que da el proveedor). */
export const identidadExterna = pgTable(
  'identidad_externa',
  {
    id: id(),
    usuarioId: uuid().notNull().references(() => usuario.id, { onDelete: 'cascade' }),
    proveedor: proveedorAcceso().notNull(),
    sujeto: text().notNull(),
    correo: text(),
    creadaEn: ahora(),
  },
  (t) => [
    uniqueIndex('identidad_externa_unica').on(t.proveedor, t.sujeto),
    index('identidad_externa_usuario').on(t.usuarioId),
  ],
);

/** Sesiones iniciadas. Se guarda solo el hash del token, nunca el token. */
export const sesion = pgTable(
  'sesion',
  {
    id: id(),
    usuarioId: uuid().notNull().references(() => usuario.id, { onDelete: 'cascade' }),
    tokenHash: text().notNull().unique(),
    creadaEn: ahora(),
    expiraEn: timestamp({ withTimezone: true }).notNull(),
    revocadaEn: timestamp({ withTimezone: true }),
  },
  (t) => [index('sesion_usuario').on(t.usuarioId)],
);

export const paciente = pgTable(
  'paciente',
  {
    usuarioId: uuid()
      .primaryKey()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    cedula: text(),
    fechaNacimiento: date(),
    /** «femenino» o «masculino»; opcional, lo ve el médico en la consulta. */
    sexo: text(),
    /** Estado de Venezuela y ciudad de residencia, para ordenar resultados cercanos. */
    estadoRegion: text(),
    ciudad: text(),
  },
  (t) => [check('paciente_sexo_valido', sql`${t.sexo} is null or ${t.sexo} in ('femenino', 'masculino')`)],
);

/** Familiares por los que el paciente puede pedir cita (hijos, padres…). */
export const familiar = pgTable(
  'familiar',
  {
    id: id(),
    pacienteId: uuid()
      .notNull()
      .references(() => paciente.usuarioId, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    parentesco: text().notNull(),
    cedula: text(),
    fechaNacimiento: date(),
    creadoEn: ahora(),
  },
  (t) => [unique('familiar_id_paciente').on(t.id, t.pacienteId), index('familiar_por_paciente').on(t.pacienteId)],
);

/** Direcciones del paciente para la atención a domicilio (la suya, la de un familiar…). */
export const direccionPaciente = pgTable(
  'direccion_paciente',
  {
    id: id(),
    pacienteId: uuid()
      .notNull()
      .references(() => paciente.usuarioId, { onDelete: 'cascade' }),
    /** Cómo la llama el paciente: «Casa», «Casa de mamá». */
    nombre: text().notNull(),
    direccion: text().notNull(),
    /** Punto de referencia: imprescindible en Venezuela para encontrar la casa. */
    referencia: text().notNull(),
    ciudad: text(),
    ubicacion: geographyPoint().notNull(),
    creadaEn: ahora(),
  },
  (t) => [index('direccion_por_paciente').on(t.pacienteId)],
);

/** Id fijo de Medicina: la profesión por defecto de los profesionales y especialidades de la versión 1. */
export const PROFESION_MEDICINA = '00000000-0000-4000-8000-000000000001';

/**
 * Profesión de quien atiende: medicina, fisioterapia, enfermería… (propuesta v3, sección 4).
 * Solo las activas aparecen en el buscador; las demás esperan a su fase.
 */
export const profesion = pgTable('profesion', {
  id: id(),
  /** Identificador estable para la app y las direcciones: `fisioterapia`. */
  slug: text().notNull().unique(),
  /** Nombre de la disciplina: «Fisioterapia». */
  nombre: text().notNull().unique(),
  /** Cómo se llama a quien la ejerce, en plural: «Fisioterapeutas». */
  plural: text().notNull(),
  area: areaSalud().notNull(),
  orden: smallint().notNull().default(0),
  activa: boolean().notNull().default(false),
});

/**
 * Profesional de salud con agenda. La tabla conserva el nombre `medico` de la
 * versión 1; desde la propuesta v3 incluye todas las profesiones.
 */
export const medico = pgTable('medico', {
  usuarioId: uuid()
    .primaryKey()
    .references(() => usuario.id, { onDelete: 'cascade' }),
  estado: estadoMedico().notNull().default('pendiente'),
  /** Título que se muestra en la ficha: «Médica», «Fisioterapeuta»… */
  profesion: text().notNull().default('Médico'),
  profesionId: uuid()
    .notNull()
    .default(PROFESION_MEDICINA)
    .references(() => profesion.id),
  cedula: text(),
  /** Número de matrícula o de colegio médico. */
  matricula: text(),
  presentacion: text(),
  /** Resumen profesional que el médico muestra en su ficha. */
  habilidades: text().array().notNull().default(sql`'{}'::text[]`),
  idiomas: text().array().notNull().default(sql`'{}'::text[]`),
  /** Lista de { titulo, institucion, anio } en el orden que elige el médico. */
  formacion: jsonb().notNull().default(sql`'[]'::jsonb`),
  /** Año en que empezó a ejercer: de ahí salen los años de experiencia. */
  ejerceDesde: smallint(),
  /**
   * Foto del carnet o del título con que se verifica el registro (nombre en el almacén privado:
   * nunca se sirve en público, solo al administrador).
   */
  documento: text(),
  /** Motivo del último rechazo o suspensión, para que el profesional sepa qué corregir. */
  motivoEstado: text(),
  revisadoEn: timestamp({ withTimezone: true }),
  revisadoPor: uuid().references(() => usuario.id),
  /** Prueba gratis que se da al aprobarlo: hasta ese día aparece en el directorio sin haber pagado. */
  pruebaHasta: date(),
  creadoEn: ahora(),
});

/** Especialidad o servicio dentro de una profesión: Cardiología, Fisioterapia deportiva, Curas y heridas… */
export const especialidad = pgTable(
  'especialidad',
  {
    id: id(),
    nombre: text().notNull().unique(),
    profesionId: uuid()
      .notNull()
      .default(PROFESION_MEDICINA)
      .references(() => profesion.id),
  },
  (t) => [index('especialidad_por_profesion').on(t.profesionId)],
);

export const medicoEspecialidad = pgTable(
  'medico_especialidad',
  {
    medicoId: uuid()
      .notNull()
      .references(() => medico.usuarioId, { onDelete: 'cascade' }),
    especialidadId: uuid()
      .notNull()
      .references(() => especialidad.id),
  },
  (t) => [primaryKey({ columns: [t.medicoId, t.especialidadId] })],
);

/** Clínica o centro médico: agrupa varias sedes (consultorios) y sus médicos. */
export const clinica = pgTable('clinica', {
  id: id(),
  /** Parte final de la dirección pública: /clinicas/<slug>. */
  slug: text().notNull().unique(),
  nombre: text().notNull(),
  descripcion: text(),
  telefono: text(),
  whatsapp: text(),
  /** Foto o logo público (https). Solo lo que el propio profesional o establecimiento sube. */
  fotoUrl: text(),
  estado: estadoAlta().notNull().default('pendiente'),
  /** Datos de prueba: no salen en el directorio público (ver `comun/pruebas.ts`). */
  esPrueba: boolean().notNull().default(false),
  creadoEn: ahora(),
});

export const consultorio = pgTable(
  'consultorio',
  {
    id: id(),
    nombre: text().notNull(),
    direccion: text().notNull(),
    estadoRegion: text(),
    ciudad: text(),
    ubicacion: geographyPoint().notNull(),
    /** Si el consultorio es una sede de una clínica. */
    clinicaId: uuid().references(() => clinica.id),
    /**
     * `domicilio`: no es un lugar sino la zona de cobertura de un profesional que atiende en casa del
     * paciente. `ubicacion` es el centro de la zona y `radioKm` hasta dónde llega.
     */
    modalidad: modalidad().notNull().default('consultorio'),
    radioKm: smallint(),
    creadoEn: ahora(),
  },
  (t) => [
    index('consultorio_por_clinica').on(t.clinicaId),
    check(
      'consultorio_domicilio_con_radio',
      sql`(${t.modalidad} = 'domicilio') = (${t.radioKm} is not null) and (${t.modalidad} = 'consultorio' or ${t.clinicaId} is null)`,
    ),
    check('consultorio_radio_valido', sql`${t.radioKm} is null or ${t.radioKm} between 1 and 100`),
  ],
);

/** Farmacias, laboratorios y centros de imagen del directorio (solo directorio y mapa). */
export const establecimiento = pgTable(
  'establecimiento',
  {
    id: id(),
    tipo: tipoEstablecimiento().notNull(),
    slug: text().notNull().unique(),
    nombre: text().notNull(),
    descripcion: text(),
    telefono: text(),
    whatsapp: text(),
    /** Horario de atención en texto, tal como lo da el establecimiento. */
    horario: text(),
    /** Foto o logo público (https). Solo lo que el propio profesional o establecimiento sube. */
    fotoUrl: text(),
    direccion: text().notNull(),
    estadoRegion: text(),
    ciudad: text(),
    ubicacion: geographyPoint().notNull(),
    estado: estadoAlta().notNull().default('pendiente'),
    /** Datos de prueba: no salen en el directorio público (ver `comun/pruebas.ts`). */
    esPrueba: boolean().notNull().default(false),
    creadoEn: ahora(),
  },
  (t) => [index('establecimiento_por_tipo').on(t.tipo, t.estado)],
);

export const tipoNegocio = pgEnum('tipo_negocio', ['clinica', 'farmacia', 'laboratorio', 'imagen', 'traslados', 'tecnica']);

/**
 * Cuenta de un negocio (Sanu Clínica, Farma o Lab): la persona que lo registra y su ficha pública,
 * una clínica (con sedes) o un establecimiento. Pasa por revisión como un profesional.
 */
export const negocio = pgTable(
  'negocio',
  {
    usuarioId: uuid()
      .primaryKey()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    tipo: tipoNegocio().notNull(),
    clinicaId: uuid()
      .unique()
      .references(() => clinica.id),
    establecimientoId: uuid()
      .unique()
      .references(() => establecimiento.id),
    /** RIF del negocio, como «J-12345678-9». */
    rif: text().notNull(),
    /** Foto del RIF o del permiso sanitario, en el almacén privado. */
    documento: text(),
    estado: estadoAlta().notNull().default('pendiente'),
    motivoEstado: text(),
    revisadoEn: timestamp({ withTimezone: true }),
    revisadoPor: uuid().references(() => usuario.id),
    pruebaHasta: date(),
    creadoEn: ahora(),
  },
  (t) => [
    check(
      'negocio_ficha_segun_tipo',
      // Se compara como texto: los valores nuevos del enum no se pueden usar en la misma migración que los añade.
      sql`(${t.tipo}::text = 'clinica') = (${t.clinicaId} is not null) and (${t.tipo}::text in ('farmacia', 'laboratorio', 'imagen')) = (${t.establecimientoId} is not null)`,
    ),
    index('negocio_por_estado').on(t.estado),
  ],
);

/**
 * Perfil de un proveedor de Sanu Traslados o Sanu Técnica: no sale en el directorio; con él recibe las
 * solicitudes de su zona (un punto de partida y hasta dónde llega).
 */
export const proveedor = pgTable(
  'proveedor',
  {
    usuarioId: uuid()
      .primaryKey()
      .references(() => negocio.usuarioId, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    descripcion: text(),
    telefono: text(),
    whatsapp: text(),
    ciudad: text().notNull(),
    base: geographyPoint().notNull(),
    radioKm: integer().notNull(),
  },
  (t) => [check('proveedor_radio', sql`${t.radioKm} between 5 and 500`)],
);

export const lineaServicio = pgEnum('linea_servicio', ['traslados', 'tecnica']);
export const estadoSolicitud = pgEnum('estado_solicitud', ['abierta', 'asignada', 'cancelada', 'cumplida']);
export const estadoPresupuesto = pgEnum('estado_presupuesto', ['enviado', 'elegido', 'descartado', 'retirado']);

/**
 * Lo que pide un paciente, un médico o una clínica: un traslado programado o un servicio técnico. Los
 * proveedores de la zona la ven sin datos de contacto ni dirección exacta hasta que eligen su presupuesto.
 */
export const solicitud = pgTable(
  'solicitud',
  {
    id: id(),
    linea: lineaServicio().notNull(),
    solicitanteId: uuid()
      .notNull()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    /** Qué se pide: el tipo de traslado o de servicio. */
    categoria: text().notNull(),
    descripcion: text().notNull(),
    /** Recogida (traslados) o dónde está el equipo (técnica). */
    direccion: text().notNull(),
    ciudad: text().notNull(),
    ubicacion: geographyPoint().notNull(),
    destinoDireccion: text(),
    destinoCiudad: text(),
    destinoUbicacion: geographyPoint(),
    idaYVuelta: boolean().notNull().default(false),
    fechaDeseada: timestamp({ withTimezone: true }),
    telefono: text().notNull(),
    estado: estadoSolicitud().notNull().default('abierta'),
    cerradaEn: timestamp({ withTimezone: true }),
    /** Por qué se canceló una solicitud con presupuesto ya elegido (se le muestra al proveedor). */
    motivoCierre: text(),
    creadoEn: ahora(),
  },
  (t) => [
    check(
      'solicitud_destino_segun_linea',
      sql`(${t.linea}::text = 'traslados') = (${t.destinoUbicacion} is not null and ${t.destinoDireccion} is not null)`,
    ),
    index('solicitud_abiertas').on(t.linea, t.estado, t.creadoEn),
    index('solicitud_por_solicitante').on(t.solicitanteId, t.creadoEn),
  ],
);

export const presupuesto = pgTable(
  'presupuesto',
  {
    id: id(),
    solicitudId: uuid()
      .notNull()
      .references(() => solicitud.id, { onDelete: 'cascade' }),
    proveedorId: uuid()
      .notNull()
      .references(() => proveedor.usuarioId, { onDelete: 'cascade' }),
    monto: numeric({ precision: 12, scale: 2 }).notNull(),
    moneda: moneda().notNull(),
    mensaje: text(),
    estado: estadoPresupuesto().notNull().default('enviado'),
    creadoEn: ahora(),
    actualizadoEn: ahora(),
  },
  (t) => [
    unique('presupuesto_uno_por_proveedor').on(t.solicitudId, t.proveedorId),
    check('presupuesto_monto', sql`${t.monto} > 0`),
    index('presupuesto_por_proveedor').on(t.proveedorId, t.creadoEn),
  ],
);

export const medicoConsultorio = pgTable(
  'medico_consultorio',
  {
    id: id(),
    medicoId: uuid()
      .notNull()
      .references(() => medico.usuarioId),
    consultorioId: uuid()
      .notNull()
      .references(() => consultorio.id),
    activo: boolean().notNull().default(true),
    /** Precio de la consulta en USD en este consultorio; vacío = «Consultar precio». */
    precioConsultaUsd: numeric({ precision: 10, scale: 2 }),
    /** A domicilio: minutos de traslado que se reservan después de cada visita. */
    margenMinutos: smallint().notNull().default(0),
    /** La clínica lo quitó de su sede: no ofrece horas ahí y el médico no puede volver a activarlo. */
    quitadoEn: timestamp({ withTimezone: true }),
  },
  (t) => [
    check('medico_consultorio_precio_positivo', sql`${t.precioConsultaUsd} is null or ${t.precioConsultaUsd} > 0`),
    check('medico_consultorio_margen_valido', sql`${t.margenMinutos} between 0 and 180`),
    unique('medico_consultorio_par_unico').on(t.medicoId, t.consultorioId),
    // Destino de las FK compuestas que obligan a que el médico coincida (10.5).
    unique('medico_consultorio_id_medico').on(t.id, t.medicoId),
  ],
);

export const estadoInvitacion = pgEnum('estado_invitacion', ['pendiente', 'aceptada', 'rechazada', 'retirada']);

/**
 * Una clínica invita a un médico a atender en una de sus sedes. Al aceptarla, la sede pasa a ser uno de
 * sus consultorios (`medico_consultorio`). Solo puede haber una pendiente por sede y médico.
 */
export const invitacionSede = pgTable(
  'invitacion_sede',
  {
    id: id(),
    consultorioId: uuid()
      .notNull()
      .references(() => consultorio.id, { onDelete: 'cascade' }),
    medicoId: uuid()
      .notNull()
      .references(() => medico.usuarioId, { onDelete: 'cascade' }),
    invitadaPor: uuid().references(() => usuario.id, { onDelete: 'set null' }),
    estado: estadoInvitacion().notNull().default('pendiente'),
    creadaEn: ahora(),
    respondidaEn: timestamp({ withTimezone: true }),
  },
  (t) => [
    uniqueIndex('invitacion_sede_una_pendiente').on(t.consultorioId, t.medicoId).where(sql`${t.estado} = 'pendiente'`),
    index('invitacion_sede_por_medico').on(t.medicoId, t.estado),
  ],
);

// ---------------------------------------------------------------------------
// Agenda
// ---------------------------------------------------------------------------
/** Bloque semanal de horario. Los turnos se calculan al vuelo (10.1). */
export const horario = pgTable(
  'horario',
  {
    id: id(),
    medicoConsultorioId: uuid()
      .notNull()
      .references(() => medicoConsultorio.id, { onDelete: 'cascade' }),
    /** 0 = domingo … 6 = sábado, como `extract(dow)` de PostgreSQL. */
    diaSemana: smallint().notNull(),
    inicio: time().notNull(),
    fin: time().notNull(),
    duracionMinutos: integer().notNull(),
    tipo: tipoHora().notNull(),
  },
  (t) => [
    check('horario_dia_valido', sql`${t.diaSemana} between 0 and 6`),
    check('horario_fin_tras_inicio', sql`${t.fin} > ${t.inicio}`),
    check('horario_duracion_valida', sql`${t.duracionMinutos} between 5 and 480`),
    index('horario_por_consultorio').on(t.medicoConsultorioId, t.diaSemana),
  ],
);

/**
 * Día del calendario que el médico ajustó a mano: ese día no se usa la plantilla semanal (`horario`)
 * sino sus propios bloques (`horario_fecha`). Sin bloques, el día queda cerrado.
 */
export const diaAjustado = pgTable(
  'dia_ajustado',
  {
    medicoId: uuid()
      .notNull()
      .references(() => medico.usuarioId, { onDelete: 'cascade' }),
    fecha: date().notNull(),
    creadoEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.medicoId, t.fecha] })],
);

/** Bloques de consulta de un día ajustado (ver `diaAjustado`). */
export const horarioFecha = pgTable(
  'horario_fecha',
  {
    id: id(),
    medicoId: uuid().notNull(),
    fecha: date().notNull(),
    medicoConsultorioId: uuid()
      .notNull()
      .references(() => medicoConsultorio.id, { onDelete: 'cascade' }),
    inicio: time().notNull(),
    fin: time().notNull(),
    duracionMinutos: integer().notNull(),
    tipo: tipoHora().notNull(),
  },
  (t) => [
    foreignKey({ columns: [t.medicoId, t.fecha], foreignColumns: [diaAjustado.medicoId, diaAjustado.fecha] }).onDelete('cascade'),
    check('horario_fecha_fin_tras_inicio', sql`${t.fin} > ${t.inicio}`),
    check('horario_fecha_duracion_valida', sql`${t.duracionMinutos} between 5 and 480`),
    index('horario_fecha_por_consultorio').on(t.medicoConsultorioId, t.fecha),
  ],
);

export const bloqueo = pgTable(
  'bloqueo',
  {
    id: id(),
    medicoId: uuid()
      .notNull()
      .references(() => medico.usuarioId),
    desde: timestamp({ withTimezone: true }).notNull(),
    hasta: timestamp({ withTimezone: true }).notNull(),
    motivo: text(),
  },
  (t) => [
    check('bloqueo_hasta_tras_desde', sql`${t.hasta} > ${t.desde}`),
    unique('bloqueo_id_medico').on(t.id, t.medicoId),
  ],
);

export const cita = pgTable(
  'cita',
  {
    id: id(),
    pacienteId: uuid()
      .notNull()
      .references(() => paciente.usuarioId),
    medicoId: uuid().notNull(),
    medicoConsultorioId: uuid().notNull(),
    inicio: timestamp({ withTimezone: true }).notNull(),
    fin: timestamp({ withTimezone: true }).notNull(),
    tipo: tipoHora().notNull(),
    estado: estadoCita().notNull(),
    /** Plazo del médico para responder una solicitud (solo en pendientes). */
    venceEn: timestamp({ withTimezone: true }),
    /** Sube cada vez que cambia la hora o el consultorio (4.4). */
    version: integer().notNull().default(1),
    motivoConsulta: text(),
    /** Si la cita es para un familiar del paciente; vacío = para el propio paciente. */
    familiarId: uuid(),
    /**
     * A domicilio: copia de la dirección del paciente al reservar (si luego la edita o la borra,
     * la cita conserva la de ese día). Solo la ve el profesional cuando la cita está confirmada.
     */
    domicilioDireccion: text(),
    domicilioReferencia: text(),
    domicilioUbicacion: geographyPoint(),
    actorFinal: actor(),
    motivoFinal: text(),
    creadaEn: ahora(),
    actualizadaEn: ahora(),
  },
  (t) => [
    foreignKey({
      name: 'cita_medico_coherente',
      columns: [t.medicoConsultorioId, t.medicoId],
      foreignColumns: [medicoConsultorio.id, medicoConsultorio.medicoId],
    }),
    foreignKey({
      name: 'cita_familiar_del_paciente',
      columns: [t.familiarId, t.pacienteId],
      foreignColumns: [familiar.id, familiar.pacienteId],
    }),
    unique('cita_id_medico').on(t.id, t.medicoId),
    unique('cita_id_medico_paciente').on(t.id, t.medicoId, t.pacienteId),
    check('cita_fin_tras_inicio', sql`${t.fin} > ${t.inicio}`),
    check(
      'cita_domicilio_completo',
      sql`num_nonnulls(${t.domicilioDireccion}, ${t.domicilioReferencia}, ${t.domicilioUbicacion}) in (0, 3)`,
    ),
    check('cita_pendiente_con_plazo', sql`${t.estado} <> 'pendiente' or ${t.venceEn} is not null`),
    index('cita_por_paciente').on(t.pacienteId, t.estado),
    index('cita_por_medico').on(t.medicoId, t.inicio),
  ],
);

/**
 * Única fuente de verdad de la agenda (10.1). La restricción de exclusión
 * (sin solapes por médico) está en `drizzle/0001_reglas.sql`.
 */
export const ocupacionAgenda = pgTable(
  'ocupacion_agenda',
  {
    id: id(),
    medicoId: uuid().notNull(),
    intervalo: tstzrange().notNull(),
    citaId: uuid(),
    bloqueoId: uuid(),
    /** La hora que el médico propone mientras el paciente decide: la cita conserva la suya. */
    cambioId: uuid(),
  },
  (t) => [
    foreignKey({
      name: 'ocupacion_cita_coherente',
      columns: [t.citaId, t.medicoId],
      foreignColumns: [cita.id, cita.medicoId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'ocupacion_bloqueo_coherente',
      columns: [t.bloqueoId, t.medicoId],
      foreignColumns: [bloqueo.id, bloqueo.medicoId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'ocupacion_cambio_coherente',
      columns: [t.cambioId, t.medicoId],
      foreignColumns: [cambioCita.id, cambioCita.medicoId],
    }).onDelete('cascade'),
    check('ocupacion_un_origen', sql`num_nonnulls(${t.citaId}, ${t.bloqueoId}, ${t.cambioId}) = 1`),
    unique('ocupacion_una_por_cita').on(t.citaId),
    unique('ocupacion_una_por_bloqueo').on(t.bloqueoId),
    unique('ocupacion_una_por_cambio').on(t.cambioId),
  ],
);

export const cambioCita = pgTable(
  'cambio_cita',
  {
    id: id(),
    citaId: uuid().notNull(),
    medicoId: uuid().notNull(),
    inicioAnterior: timestamp({ withTimezone: true }).notNull(),
    finAnterior: timestamp({ withTimezone: true }).notNull(),
    medicoConsultorioAnteriorId: uuid().notNull(),
    inicioPropuesto: timestamp({ withTimezone: true }).notNull(),
    finPropuesto: timestamp({ withTimezone: true }).notNull(),
    medicoConsultorioPropuestoId: uuid().notNull(),
    motivo: text(),
    estado: estadoCambio().notNull().default('pendiente'),
    /**
     * La cita conserva su hora mientras el paciente decide (citas ya confirmadas): si rechaza
     * o no responde, sigue en pie. Si es falso (solicitudes pendientes), la hora se movió al proponer.
     */
    conservaOriginal: boolean().notNull().default(false),
    venceEn: timestamp({ withTimezone: true }).notNull(),
    creadoEn: ahora(),
    respondidoEn: timestamp({ withTimezone: true }),
  },
  (t) => [
    foreignKey({
      name: 'cambio_cita_coherente',
      columns: [t.citaId, t.medicoId],
      foreignColumns: [cita.id, cita.medicoId],
    }),
    foreignKey({
      name: 'cambio_consultorio_propuesto_coherente',
      columns: [t.medicoConsultorioPropuestoId, t.medicoId],
      foreignColumns: [medicoConsultorio.id, medicoConsultorio.medicoId],
    }),
    foreignKey({
      name: 'cambio_consultorio_anterior_coherente',
      columns: [t.medicoConsultorioAnteriorId, t.medicoId],
      foreignColumns: [medicoConsultorio.id, medicoConsultorio.medicoId],
    }),
    // Para que la ocupación de la hora propuesta sea siempre del mismo médico.
    unique('cambio_id_medico').on(t.id, t.medicoId),
    // Como mucho una propuesta pendiente por cita (10.2).
    uniqueIndex('cambio_una_pendiente_por_cita').on(t.citaId).where(sql`${t.estado} = 'pendiente'`),
  ],
);

// ---------------------------------------------------------------------------
// Historial clínico (Row Level Security en `drizzle/0001_reglas.sql`)
// ---------------------------------------------------------------------------
export const notaClinica = pgTable(
  'nota_clinica',
  {
    id: id(),
    citaId: uuid().notNull(),
    medicoId: uuid().notNull(),
    pacienteId: uuid().notNull(),
    /** Contenido cifrado por la API antes de guardarlo. */
    contenidoCifrado: text().notNull(),
    estado: estadoNota().notNull().default('borrador'),
    firmadaEn: timestamp({ withTimezone: true }),
    corrigeA: uuid(),
    creadaEn: ahora(),
  },
  (t) => [
    foreignKey({
      name: 'nota_cita_coherente',
      columns: [t.citaId, t.medicoId, t.pacienteId],
      foreignColumns: [cita.id, cita.medicoId, cita.pacienteId],
    }),
    foreignKey({ name: 'nota_corrige_a', columns: [t.corrigeA], foreignColumns: [t.id] }),
    check('nota_firmada_con_fecha', sql`${t.estado} <> 'firmada' or ${t.firmadaEn} is not null`),
  ],
);

export const adjunto = pgTable(
  'adjunto',
  {
    id: id(),
    notaId: uuid()
      .notNull()
      .references(() => notaClinica.id),
    nombre: text().notNull(),
    tipo: text().notNull(),
    tamano: integer().notNull(),
    estado: estadoAdjunto().notNull().default('subiendo'),
    sha256: text(),
    /** Ruta del archivo cifrado en el disco privado del servidor. */
    ruta: text().notNull(),
    creadoEn: ahora(),
  },
  (t) => [
    check('adjunto_tipo_permitido', sql`${t.tipo} in ('application/pdf', 'image/jpeg', 'image/png')`),
    check('adjunto_tamano_maximo', sql`${t.tamano} > 0 and ${t.tamano} <= 10485760`),
  ],
);

/** Registro de accesos al historial: solo inserción (10.3). */
export const accesoHistorial = pgTable('acceso_historial', {
  id: id(),
  usuarioId: uuid()
    .notNull()
    .references(() => usuario.id),
  tipoAcceso: tipoAcceso().notNull(),
  recursoSolicitadoId: uuid().notNull(),
  resultado: resultadoAcceso().notNull(),
  pacienteId: uuid().references(() => paciente.usuarioId),
  notaId: uuid().references(() => notaClinica.id),
  adjuntoId: uuid().references(() => adjunto.id),
  fecha: ahora(),
});

// ---------------------------------------------------------------------------
// Reintentos seguros (10.4)
// ---------------------------------------------------------------------------
export const idempotencia = pgTable(
  'idempotencia',
  {
    id: id(),
    usuarioId: uuid()
      .notNull()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    clave: text().notNull(),
    operacion: text().notNull(),
    huellaPeticion: text().notNull(),
    estadoHttp: integer(),
    respuesta: jsonb(),
    creadaEn: ahora(),
    expiraEn: timestamp({ withTimezone: true }).notNull(),
  },
  (t) => [unique('idempotencia_clave_por_usuario').on(t.usuarioId, t.clave)],
);

// ---------------------------------------------------------------------------
// Avisos (4.4)
// ---------------------------------------------------------------------------
export const aviso = pgTable(
  'aviso',
  {
    id: id(),
    usuarioId: uuid()
      .notNull()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    claveEvento: text().notNull(),
    tipo: tipoAviso().notNull(),
    destino: destinoAviso().notNull(),
    citaId: uuid().references(() => cita.id),
    versionCita: integer(),
    titulo: text().notNull(),
    cuerpo: text().notNull(),
    creadoEn: ahora(),
    leidoEn: timestamp({ withTimezone: true }),
  },
  (t) => [
    unique('aviso_unico_por_evento').on(t.usuarioId, t.claveEvento),
    index('aviso_bandeja').on(t.usuarioId, t.creadoEn),
  ],
);

export const dispositivo = pgTable(
  'dispositivo',
  {
  id: id(),
  usuarioId: uuid()
    .notNull()
    .references(() => usuario.id, { onDelete: 'cascade' }),
  /** El teléfono recibe avisos mientras esta sesión siga abierta: al cerrarla o vencer, dejan de llegar. */
  sesionId: uuid()
    .notNull()
    .references(() => sesion.id, { onDelete: 'cascade' }),
  plataforma: plataforma().notNull(),
  /** Token nativo de FCM o APNs (no el de Expo). */
  tokenPush: text().notNull().unique(),
  creadoEn: ahora(),
},
  (t) => [index('dispositivo_usuario').on(t.usuarioId), index('dispositivo_sesion').on(t.sesionId)],
);

/**
 * Notificación de «mensaje nuevo» para un teléfono. Los mensajes no son avisos de la bandeja, por eso van
 * aparte de `envio_aviso`. Mientras hay una pendiente de la misma conversación no se crea otra.
 */
export const envioMensaje = pgTable(
  'envio_mensaje',
  {
    id: id(),
    dispositivoId: uuid()
      .notNull()
      .references(() => dispositivo.id, { onDelete: 'cascade' }),
    /** La conversación que abre: la otra persona o el equipo de Sanu (`EQUIPO_ID`, que no es un usuario). */
    contraparteId: uuid().notNull(),
    estado: estadoEnvio().notNull().default('pendiente'),
    intentos: integer().notNull().default(0),
    ultimoIntentoEn: timestamp({ withTimezone: true }),
    error: text(),
    creadoEn: ahora(),
  },
  (t) => [
    uniqueIndex('envio_mensaje_pendiente').on(t.dispositivoId, t.contraparteId).where(sql`${t.estado} = 'pendiente'`),
    index('envio_mensaje_por_enviar').on(t.estado).where(sql`${t.estado} in ('pendiente', 'enviando')`),
  ],
);

export const envioAviso = pgTable(
  'envio_aviso',
  {
    id: id(),
    avisoId: uuid()
      .notNull()
      .references(() => aviso.id, { onDelete: 'cascade' }),
    dispositivoId: uuid().references(() => dispositivo.id, { onDelete: 'cascade' }),
    canal: canalAviso().notNull(),
    estado: estadoEnvio().notNull().default('pendiente'),
    intentos: integer().notNull().default(0),
    ultimoIntentoEn: timestamp({ withTimezone: true }),
    error: text(),
  },
  (t) => [
    unique('envio_unico').on(t.avisoId, t.canal, t.dispositivoId).nullsNotDistinct(),
    index('envio_por_enviar').on(t.estado).where(sql`${t.estado} in ('pendiente', 'enviando')`),
  ],
);

// ---------------------------------------------------------------------------
// Pagos (4.5). Sin solapes entre períodos no anulados: ver `0001_reglas.sql`.
// ---------------------------------------------------------------------------
export const pago = pgTable(
  'pago',
  {
    id: id(),
    /** De quién es el pago: un profesional (`medicoId`) o un negocio (`negocioId`), nunca los dos. */
    medicoId: uuid().references(() => medico.usuarioId),
    negocioId: uuid().references(() => negocio.usuarioId),
    registradoPor: uuid().references(() => usuario.id),
    concepto: conceptoPago().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    moneda: moneda().notNull(),
    metodo: metodoPago().notNull(),
    origen: origenPago().notNull().default('manual'),
    referencia: text(),
    fechaPago: date().notNull(),
    periodoDesde: date().notNull(),
    periodoHasta: date().notNull(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid().references(() => usuario.id),
    motivoAnulacion: text(),
    creadoEn: ahora(),
  },
  (t) => [
    check('pago_monto_positivo', sql`${t.monto} > 0`),
    check('pago_de_alguien', sql`num_nonnulls(${t.medicoId}, ${t.negocioId}) = 1`),
    check('pago_negocio_solo_suscripcion', sql`${t.negocioId} is null or ${t.concepto} = 'suscripcion'`),
    check('pago_periodo_valido', sql`${t.periodoHasta} >= ${t.periodoDesde}`),
    check(
      'pago_anulacion_completa',
      sql`(${t.anuladoEn} is null) = (${t.anuladoPor} is null) and (${t.anuladoEn} is null) = (${t.motivoAnulacion} is null)`,
    ),
  ],
);

// ---------------------------------------------------------------------------
// Ajustes que cambia el administrador (p. ej. la tasa BCV del día).
// ---------------------------------------------------------------------------
export const ajuste = pgTable('ajuste', {
  clave: text().primaryKey(),
  valor: jsonb().notNull(),
  actualizadoEn: ahora(),
  actualizadoPor: uuid().references(() => usuario.id),
});

// ---------------------------------------------------------------------------
// Mensajes de contacto (asistente de la web). Los responde el equipo; nunca
// se muestran a otros usuarios.
// ---------------------------------------------------------------------------
export const motivoContacto = pgEnum('motivo_contacto', ['general', 'profesional', 'problema']);

export const mensajeContacto = pgTable(
  'mensaje_contacto',
  {
    id: id(),
    usuarioId: uuid().references(() => usuario.id, { onDelete: 'set null' }),
    motivo: motivoContacto().notNull().default('general'),
    nombre: text().notNull(),
    correo: text().notNull(),
    mensaje: text().notNull(),
    atendidoEn: timestamp({ withTimezone: true }),
    creadoEn: ahora(),
  },
  (t) => [
    check('mensaje_contacto_largos', sql`length(${t.nombre}) <= 80 and length(${t.correo}) <= 120 and length(${t.mensaje}) <= 2000`),
    index('mensaje_contacto_pendientes').on(t.creadoEn).where(sql`${t.atendidoEn} is null`),
  ],
);

// ---------------------------------------------------------------------------
// Mensajes entre paciente y médico
// ---------------------------------------------------------------------------

/**
 * Una conversación por pareja paciente–médico. Se crea con el primer mensaje.
 * El paciente puede escribir desde su primera cita confirmada con ese médico;
 * el médico puede cerrarla, y una cita nueva del paciente la vuelve a abrir.
 */
export const conversacion = pgTable(
  'conversacion',
  {
    id: id(),
    pacienteId: uuid()
      .notNull()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    medicoId: uuid()
      .notNull()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    creadaEn: ahora(),
    ultimoMensajeEn: timestamp({ withTimezone: true }),
    /** Hasta dónde leyó cada parte: los mensajes posteriores del otro cuentan como no leídos. */
    leidoPacienteEn: timestamp({ withTimezone: true }),
    leidoMedicoEn: timestamp({ withTimezone: true }),
    /** La cierra el médico; el paciente no puede escribir hasta tener una cita nueva. */
    cerradaEn: timestamp({ withTimezone: true }),
  },
  (t) => [
    unique('conversacion_pareja_unica').on(t.pacienteId, t.medicoId),
    index('conversacion_medico').on(t.medicoId, t.ultimoMensajeEn),
    check('conversacion_partes_distintas', sql`${t.pacienteId} <> ${t.medicoId}`),
  ],
);

export const mensaje = pgTable(
  'mensaje',
  {
    /** Lo genera la app: reenviar el mismo mensaje no lo duplica. */
    id: uuid().primaryKey(),
    conversacionId: uuid()
      .notNull()
      .references(() => conversacion.id, { onDelete: 'cascade' }),
    autorId: uuid()
      .notNull()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    /** Texto cifrado por la API antes de guardarlo (puede llevar datos de salud). */
    contenidoCifrado: text().notNull(),
    creadoEn: ahora(),
  },
  (t) => [index('mensaje_conversacion').on(t.conversacionId, t.creadoEn)],
);

// ---------------------------------------------------------------------------
// Soporte: conversación de cada usuario con el equipo de Sanu. Aparte de los mensajes entre paciente y
// médico, que el equipo nunca ve.
// ---------------------------------------------------------------------------

export const conversacionSoporte = pgTable(
  'conversacion_soporte',
  {
    id: id(),
    usuarioId: uuid()
      .notNull()
      .unique()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    creadaEn: ahora(),
    ultimoMensajeEn: timestamp({ withTimezone: true }),
    /** Hasta dónde leyó el usuario, y hasta dónde el equipo (cualquier administrador). */
    leidoUsuarioEn: timestamp({ withTimezone: true }),
    leidoEquipoEn: timestamp({ withTimezone: true }),
  },
  (t) => [index('conversacion_soporte_reciente').on(t.ultimoMensajeEn)],
);

export const mensajeSoporte = pgTable(
  'mensaje_soporte',
  {
    /** Lo genera la app: reenviar el mismo mensaje no lo duplica. */
    id: uuid().primaryKey(),
    conversacionId: uuid()
      .notNull()
      .references(() => conversacionSoporte.id, { onDelete: 'cascade' }),
    /** Quién lo escribió: el usuario o el administrador que respondió. */
    autorId: uuid().references(() => usuario.id, { onDelete: 'set null' }),
    delEquipo: boolean().notNull(),
    /** Cifrado como los demás mensajes: puede contar algo de salud. */
    contenidoCifrado: text().notNull(),
    creadoEn: ahora(),
  },
  (t) => [index('mensaje_soporte_conversacion').on(t.conversacionId, t.creadoEn)],
);

export const destinoComunicado = pgEnum('destino_comunicado', ['pacientes', 'profesionales', 'negocios', 'todos']);

/** Aviso general del equipo a un grupo (llega como aviso a cada persona). Se guarda para el historial. */
export const comunicado = pgTable('comunicado', {
  id: id(),
  autorId: uuid().references(() => usuario.id, { onDelete: 'set null' }),
  destino: destinoComunicado().notNull(),
  /** Nula: todo el país. */
  ciudad: text(),
  titulo: text().notNull(),
  cuerpo: text().notNull(),
  enviados: integer().notNull(),
  creadoEn: ahora(),
});

/**
 * Una búsqueda del directorio, para las métricas del piloto (búsquedas sin disponibilidad y conversión).
 * Anónima: sin usuario, sin el texto escrito (puede contar un síntoma) y sin ubicación; solo los filtros
 * elegidos de listas cerradas y cuántos resultados salieron. Se borra a los 180 días.
 */
export const busqueda = pgTable(
  'busqueda',
  {
    id: id(),
    creadoEn: ahora(),
    ciudad: text(),
    profesion: text(),
    area: text(),
    modalidad: text(),
    /** Si escribieron algo en el buscador (el texto no se guarda). */
    conTexto: boolean().notNull().default(false),
    resultados: integer().notNull(),
    /** Cuántos de esos resultados tenían alguna hora libre. */
    conHora: integer().notNull(),
  },
  (t) => [index('busqueda_por_fecha').on(t.creadoEn)],
);
