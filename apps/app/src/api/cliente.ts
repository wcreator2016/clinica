/**
 * Cliente de la API de Sanu. La dirección se fija con EXPO_PUBLIC_API_URL
 * (ver apps/app/.env.example). En un teléfono físico, `localhost` no sirve:
 * hay que usar la IP del ordenador en la red local.
 */
export const URL_API = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

/** Clave para reintentos seguros: una por intento de acción, no por petición. */
export function nuevaClave(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 8)}`;
}

/** Quien guarda la sesión se apunta aquí para enterarse de que la API ya no acepta su token. */
let alVencerSesion: ((token: string) => void) | null = null;

/** La API respondió 401 a una petición con token: la sesión caducó, se cerró en otro sitio o la cuenta ya no existe. */
export function escucharSesionVencida(oyente: (token: string) => void): () => void {
  alVencerSesion = oyente;
  return () => {
    if (alVencerSesion === oyente) alVencerSesion = null;
  };
}

let tokenDePrueba: string | null = null;

/**
 * Las cuentas de prueba envían su sesión también a las rutas públicas: así la API les enseña el directorio con
 * los datos de prueba, que a los demás les oculta. Las cuentas reales nunca la envían donde no hace falta.
 */
export const usarTokenDePrueba = (token: string | null) => {
  tokenDePrueba = token;
};

/**
 * El contenido de una respuesta; vacía, `null`. Si la conexión se cortó a la mitad, una respuesta correcta
 * no se da por buena: las pantallas esperan sus datos completos.
 */
async function leerCuerpo(respuesta: Response) {
  try {
    const texto = await respuesta.text();
    return texto ? JSON.parse(texto) : null;
  } catch {
    if (!respuesta.ok) return null;
    throw new ErrorApi(0, 'sin_conexion', 'Sin conexión. Revisa tu internet.');
  }
}

export async function pedir<T>(
  ruta: string,
  opciones: { metodo?: string; token?: string | null; cuerpo?: unknown; clave?: string } = {},
): Promise<T> {
  const token = opciones.token ?? (opciones.metodo ? null : tokenDePrueba);
  let respuesta: Response;
  try {
    respuesta = await fetch(`${URL_API}${ruta}`, {
      method: opciones.metodo ?? 'GET',
      headers: {
        ...(opciones.cuerpo !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(opciones.clave ? { 'idempotency-key': opciones.clave } : {}),
      },
      body: opciones.cuerpo !== undefined ? JSON.stringify(opciones.cuerpo) : undefined,
    });
  } catch {
    throw new ErrorApi(0, 'sin_conexion', 'Sin conexión. Revisa tu internet.');
  }
  if (respuesta.status === 204) return undefined as T;
  const datos = await leerCuerpo(respuesta);
  if (!respuesta.ok) {
    if (respuesta.status === 401 && opciones.token) alVencerSesion?.(opciones.token);
    // Si la API dice qué campo falla, se muestra eso en vez del aviso general «Revisa los datos enviados».
    const problemas = Array.isArray(datos?.detalle)
      ? datos.detalle.map((d: { problema?: unknown }) => d?.problema).filter((p: unknown): p is string => typeof p === 'string')
      : [];
    throw new ErrorApi(
      respuesta.status,
      datos?.error ?? 'error',
      problemas.length > 0 ? problemas.join(' ') : (datos?.mensaje ?? 'Algo salió mal. Inténtalo de nuevo.'),
    );
  }
  return datos as T;
}

/** Sube la foto de perfil ya recortada (JPEG). La API le quita los metadatos. */
export async function subirFoto(token: string, foto: Blob): Promise<{ fotoUrl: string }> {
  return subirJpeg('/perfil/foto', token, foto);
}

/** Envía una imagen JPEG ya preparada en el navegador (foto de perfil, documento de verificación). */
export async function subirJpeg<T>(ruta: string, token: string, foto: Blob): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`${URL_API}${ruta}`, {
      method: 'PUT',
      headers: { 'content-type': 'image/jpeg', authorization: `Bearer ${token}` },
      body: foto,
    });
  } catch {
    throw new ErrorApi(0, 'sin_conexion', 'Sin conexión. Revisa tu internet.');
  }
  const datos = await leerCuerpo(respuesta);
  if (!respuesta.ok) throw new ErrorApi(respuesta.status, datos?.error ?? 'error', datos?.mensaje ?? 'No pudimos subir la foto.');
  return datos;
}

/** Descarga una imagen privada con la sesión y devuelve una dirección local para mostrarla. */
export async function imagenPrivada(ruta: string, token: string): Promise<string> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`${URL_API}${ruta}`, { headers: { authorization: `Bearer ${token}` } });
  } catch {
    throw new ErrorApi(0, 'sin_conexion', 'Sin conexión. Revisa tu internet.');
  }
  if (!respuesta.ok) {
    const datos = await respuesta.json().catch(() => null);
    throw new ErrorApi(respuesta.status, datos?.error ?? 'error', datos?.mensaje ?? 'No pudimos cargar la imagen.');
  }
  return URL.createObjectURL(await respuesta.blob());
}

// ---------------------------------------------------------------------------
// Tipos de las respuestas
// ---------------------------------------------------------------------------
export interface Usuario {
  id: string;
  rol: 'paciente' | 'medico' | 'admin' | 'negocio';
  nombre: string;
  /** Cuenta de prueba: ve en el directorio los datos de prueba. */
  esPrueba?: boolean;
}

export type EstadoProfesional = 'pendiente' | 'aprobado' | 'rechazado' | 'suspendido';

/** Estado de la cuenta de un profesional: su revisión, su verificación y lo que le falta para recibir citas. */
export type TipoNegocio = 'clinica' | 'farmacia' | 'laboratorio' | 'imagen' | 'traslados' | 'tecnica';

/** La cuenta de un negocio (Sanu Clínica, Farma o Lab), como la devuelve `/negocio/cuenta`. */
export interface CuentaNegocio {
  tipo: TipoNegocio;
  estado: EstadoProfesional;
  motivo: string | null;
  rif: string;
  documento: boolean;
  revisadoEn: string | null;
  pruebaHasta: string | null;
  pagadoHasta: string | null;
  visible: boolean;
  ficha: {
    slug: string;
    nombre: string;
    descripcion: string | null;
    telefono: string | null;
    whatsapp: string | null;
    horario: string | null;
    direccion: string | null;
    ciudad: string | null;
    estadoRegion: string | null;
    lat: number | null;
    lng: number | null;
  };
  sedes: number;
  /** Solo proveedores (Traslados y Técnica): la zona que cubren. */
  zona: ZonaProveedor | null;
}

export interface ZonaProveedor {
  ciudad: string;
  lat: number;
  lng: number;
  radioKm: number;
}

export type LineaServicio = 'traslados' | 'tecnica';
export type EstadoSolicitud = 'abierta' | 'asignada' | 'cumplida' | 'cancelada' | 'vencida';

/** Una solicitud propia en la lista de `/servicios`. */
export interface SolicitudResumen {
  id: string;
  linea: LineaServicio;
  categoria: string;
  ciudad: string;
  destinoCiudad: string | null;
  fechaDeseada: string | null;
  creadoEn: string;
  estado: EstadoSolicitud;
  presupuestos: number;
}

export interface PresupuestoRecibido {
  id: string;
  monto: number;
  moneda: 'USD' | 'VES';
  mensaje: string | null;
  estado: 'enviado' | 'elegido';
  enviadoEn: string;
  proveedor: { nombre: string; ciudad: string; descripcion: string | null };
  contacto: { telefono: string | null; whatsapp: string | null; correo: string } | null;
}

export interface SolicitudDetalle extends Omit<SolicitudResumen, 'presupuestos'> {
  descripcion: string;
  direccion: string;
  lat: number;
  lng: number;
  destinoDireccion: string | null;
  destinoLat: number | null;
  destinoLng: number | null;
  idaYVuelta: boolean;
  telefono: string;
  cerradaEn: string | null;
  /** Por qué se canceló (obligatorio si ya había proveedor elegido). */
  motivoCierre: string | null;
  presupuestos: PresupuestoRecibido[];
}

/** Una solicitud tal como la ve un proveedor: sin contacto hasta que eligen su presupuesto. */
export interface SolicitudProveedor {
  id: string;
  linea: LineaServicio;
  categoria: string;
  descripcion: string;
  ciudad: string;
  destinoCiudad: string | null;
  idaYVuelta: boolean;
  fechaDeseada: string | null;
  creadoEn: string;
  distanciaKm: number;
  trayectoKm: number | null;
  estado: EstadoSolicitud;
  presupuestos: number;
  /** Si cancelaron después de elegir su presupuesto: el motivo que dio quien lo pidió. */
  motivoCancelacion: string | null;
  miPresupuesto: { id: string; monto: number; moneda: 'USD' | 'VES'; mensaje: string | null; estado: 'enviado' | 'elegido' | 'descartado' | 'retirado' } | null;
  contacto: {
    nombre: string;
    telefono: string;
    direccion: string;
    lat: number;
    lng: number;
    destinoDireccion: string | null;
    destinoLat: number | null;
    destinoLng: number | null;
  } | null;
}

export interface SedeNegocio {
  id: string;
  nombre: string;
  direccion: string;
  ciudad: string | null;
  estadoRegion: string | null;
  lat: number;
  lng: number;
  medicos: number;
}

export interface CuentaProfesional {
  estado: EstadoProfesional;
  motivo: string | null;
  titulo: string;
  profesion: string;
  cedula: string | null;
  matricula: string | null;
  documento: boolean;
  revisadoEn: string | null;
  pruebaHasta: string | null;
  pagadoHasta: string | null;
  visible: boolean;
  consultorios: number;
  bloquesHorario: number;
}

/** Profesión que se puede registrar, con los títulos entre los que se elige. */
export interface ProfesionRegistro {
  slug: string;
  nombre: string;
  area: string;
  titulos: string[];
}

export interface ConsultorioPropio {
  medicoConsultorioId: string;
  nombre: string;
  direccion: string;
  ciudad: string | null;
  estadoRegion: string | null;
  lat: number;
  lng: number;
  precioUsd: number | null;
  activo: boolean;
  /** Lo comparte con otros profesionales o es sede de una clínica: el lugar no se cambia desde aquí. */
  compartido: boolean;
  /** Si es la sede de una clínica, su nombre. */
  clinica: string | null;
  /** La clínica lo quitó de la sede: solo vuelve si lo invita de nuevo. */
  quitado: boolean;
}

/** Invitación pendiente de una clínica para atender en una de sus sedes. */
export interface InvitacionSede {
  id: string;
  clinica: string;
  sede: string;
  direccion: string;
  ciudad: string | null;
  creadaEn: string;
}

/** Médicos e invitaciones pendientes de una sede, para el panel de la clínica. */
export interface EquipoSede {
  sedeId: string;
  medicos: { medicoConsultorioId: string; medicoId: string; nombre: string; profesion: string; activo: boolean; quitado: boolean }[];
  invitaciones: { id: string; nombre: string; correo: string; creadaEn: string }[];
}

export interface ProximaHora {
  inicio: string;
  tipo: 'automatica' | 'flexible';
}

/** Tarjeta del directorio: un médico, en su consultorio más cercano o con hora más pronto. */
export interface MedicoListado {
  medicoConsultorioId: string;
  medicoId: string;
  nombre: string;
  /** Título que se muestra: «Médica», «Fisioterapeuta»… */
  profesion: string;
  /** Profesión del catálogo: `medicina`, `fisioterapia`… */
  profesionSlug: string;
  /** Nombre de la disciplina: «Fisioterapia». */
  disciplina: string;
  area: AreaSalud;
  /** Foto o logo que sube el propio profesional o establecimiento (https). */
  fotoUrl: string | null;
  consultorioId: string;
  consultorioNombre: string;
  direccion: string;
  ciudad: string | null;
  estadoRegion: string | null;
  lat: number;
  lng: number;
  precioUsd: number | null;
  clinicaSlug: string | null;
  clinicaNombre: string | null;
  distanciaMetros: number | null;
  /** `domicilio`: la tarjeta muestra su zona de cobertura en vez de un consultorio. */
  modalidad: Modalidad;
  /** A domicilio: hasta cuántos km llega desde el centro de su zona. */
  radioKm: number | null;
  /** Atiende también a domicilio (aunque la tarjeta muestre un consultorio). */
  aDomicilio: boolean;
  especialidades: string[];
  /** Cuántos consultorios tiene en total. */
  consultorios: number;
  proximaHora: ProximaHora | null;
}

/** Dónde se atiende: en un consultorio o en casa del paciente. */
export type Modalidad = 'consultorio' | 'domicilio';

/** Dirección guardada del paciente, para la atención a domicilio. */
export interface Direccion {
  id: string;
  nombre: string;
  direccion: string;
  referencia: string;
  ciudad: string | null;
  lat: number;
  lng: number;
}

export interface ConsultorioPerfil {
  medicoConsultorioId: string;
  consultorioId: string;
  /** `domicilio`: es su zona de cobertura; `lat`/`lng` son el centro y `radioKm` hasta dónde llega. */
  modalidad: Modalidad;
  radioKm: number | null;
  nombre: string;
  direccion: string;
  ciudad: string | null;
  estadoRegion: string | null;
  lat: number;
  lng: number;
  precioUsd: number | null;
  clinicaSlug: string | null;
  clinicaNombre: string | null;
  proximaHora: ProximaHora | null;
}

export interface Formacion {
  titulo: string;
  institucion: string;
  anio: number | null;
}

/** Resumen profesional que el médico escribe en su perfil y que sale en su ficha. */
export interface ResumenMedico {
  presentacion: string | null;
  habilidades: string[];
  idiomas: string[];
  formacion: Formacion[];
  /** Año en que empezó a ejercer. */
  ejerceDesde: number | null;
}

export interface PerfilMedico extends ResumenMedico {
  medicoId: string;
  nombre: string;
  profesion: string;
  profesionSlug: string;
  disciplina: string;
  area: AreaSalud;
  /** Foto o logo que sube el propio profesional o establecimiento (https). */
  fotoUrl: string | null;
  especialidades: string[];
  consultorios: ConsultorioPerfil[];
}

/** Especialidad o servicio de una profesión. */
export interface Especialidad {
  id: string;
  nombre: string;
  /** Slug de su profesión. */
  profesion: string;
}

/** Áreas en que se agrupan las profesiones (docs/propuesta-v3-servicios.md). */
export type AreaSalud = 'consulta' | 'terapias' | 'enfermeria' | 'diagnostico' | 'traslados' | 'biomedica';

/** Profesión abierta en el directorio. */
export interface Profesion {
  slug: string;
  /** «Fisioterapia». */
  nombre: string;
  /** «Fisioterapeutas». */
  plural: string;
  area: AreaSalud;
}

export interface ClinicaListada {
  slug: string;
  nombre: string;
  descripcion: string | null;
  telefono: string | null;
  whatsapp: string | null;
  /** Foto o logo que sube el propio profesional o establecimiento (https). */
  fotoUrl: string | null;
  sedes: number;
  /** Dónde está cada sede, para la distancia y «Cómo llegar». */
  puntos?: { direccion: string; ciudad: string | null; lat: number; lng: number }[];
  ciudades: string[];
  medicos: number;
}

export interface Sede {
  id: string;
  nombre: string;
  direccion: string;
  ciudad: string | null;
  estadoRegion: string | null;
  lat: number;
  lng: number;
}

export interface PerfilClinica {
  slug: string;
  nombre: string;
  descripcion: string | null;
  telefono: string | null;
  whatsapp: string | null;
  /** Foto o logo que sube el propio profesional o establecimiento (https). */
  fotoUrl: string | null;
  sedes: Sede[];
  medicos: MedicoListado[];
}

export interface Establecimiento {
  slug: string;
  /** `imagen`: centro de radiología e imagen (rayos X, ecografía…). */
  tipo: 'farmacia' | 'laboratorio' | 'imagen';
  nombre: string;
  descripcion: string | null;
  telefono: string | null;
  whatsapp: string | null;
  horario: string | null;
  /** Foto o logo que sube el propio profesional o establecimiento (https). */
  fotoUrl: string | null;
  direccion: string;
  ciudad: string | null;
  estadoRegion: string | null;
  lat: number;
  lng: number;
}

/** Datos de la propia cuenta (pantalla de perfil). */
export interface PerfilCuenta {
  rol: Usuario['rol'];
  nombre: string;
  correo: string;
  telefono: string | null;
  fotoUrl: string | null;
  tieneClave: boolean;
  cedula: string | null;
  fechaNacimiento: string | null;
  sexo: 'femenino' | 'masculino' | null;
  estadoRegion: string | null;
  ciudad: string | null;
  /** Proveedores enlazados: «google», «facebook». */
  vinculadas: string[];
  /** Si recibe por correo los avisos importantes (citas y cuenta). */
  avisosCorreo: boolean;
}

/** Familiar por el que el paciente puede pedir cita. */
export interface Familiar {
  id: string;
  nombre: string;
  parentesco: string;
  cedula: string | null;
  fechaNacimiento: string | null;
}

/** Tasa BCV publicada por el administrador (Bs. por 1 USD). */
export interface TasaBcv {
  valor: number;
  fecha: string;
}

export interface Turno {
  inicio: string;
  fin: string;
  tipo: 'automatica' | 'flexible';
}

export interface MiCita {
  id: string;
  estado: import('@/tema/tokens').EstadoCita;
  tipo: 'automatica' | 'flexible';
  inicio: string;
  fin: string;
  venceEn: string | null;
  medicoId: string;
  medicoConsultorioId: string;
  medicoNombre: string;
  consultorioNombre: string;
  consultorioDireccion: string;
  /** `domicilio`: el profesional va a la dirección guardada en la cita. */
  modalidad: Modalidad;
  domicilioDireccion: string | null;
  domicilioReferencia: string | null;
  lat: number;
  lng: number;
  inicioPropuesto: string | null;
  propuestaVenceEn: string | null;
  motivoPropuesta: string | null;
  /** Mientras el paciente decide el cambio, la cita conserva su hora: si lo rechaza o no responde, sigue en pie. */
  conservaHora: boolean | null;
  /** Consultorio de la hora propuesta (puede ser otro del mismo médico). */
  consultorioPropuesto: string | null;
  direccionPropuesta: string | null;
  motivoFinal: string | null;
}

/** Cita vista por el médico: solicitudes por responder, cambios en espera y próximas. */
export interface CitaMedico {
  id: string;
  estado: 'pendiente' | 'confirmada' | 'cambio_propuesto' | 'atendida' | 'no_asistio';
  tipo: 'automatica' | 'flexible';
  inicio: string;
  fin: string;
  venceEn: string | null;
  medicoConsultorioId: string;
  /** Cuenta del paciente (también si la cita es para un familiar suyo): para escribirle. */
  pacienteId: string;
  pacienteNombre: string;
  /** Si la cita es para un familiar del paciente. */
  parentesco: string | null;
  motivoConsulta: string | null;
  consultorioNombre: string;
  modalidad: Modalidad;
  /** A domicilio: la dirección del paciente, solo en citas confirmadas o ya atendidas. */
  domicilioDireccion: string | null;
  domicilioReferencia: string | null;
  domicilioLat: number | null;
  domicilioLng: number | null;
  inicioPropuesto: string | null;
  propuestaVenceEn: string | null;
  motivoPropuesta: string | null;
  /** Mientras el paciente decide el cambio, la cita conserva su hora: si lo rechaza o no responde, sigue en pie. */
  conservaHora: boolean | null;
  consultorioPropuesto: string | null;
  motivoFinal: string | null;
}

/** Hora libre del médico para proponer un cambio. */
export interface HoraLibre {
  medicoConsultorioId: string;
  consultorioNombre: string;
  /** Solo se proponen horas de la misma modalidad que la cita. */
  modalidad: Modalidad;
  inicio: string;
  fin: string;
  tipo: 'automatica' | 'flexible';
}

export interface AvisoBandeja {
  id: string;
  tipo: string;
  destino: string;
  citaId: string | null;
  titulo: string;
  cuerpo: string;
  creadoEn: string;
  leidoEn: string | null;
}
