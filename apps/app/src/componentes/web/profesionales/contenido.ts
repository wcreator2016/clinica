import {
  Ambulance,
  Bell,
  BookUser,
  Building2,
  ClipboardList,
  CalendarClock,
  CalendarRange,
  Clock,
  DollarSign,
  FlaskConical,
  Hospital,
  type LucideIcon,
  LockKeyhole,
  MapPin,
  MapPinned,
  MessageCircle,
  Navigation,
  Pill,
  Search,
  Send,
  ShieldCheck,
  Stethoscope,
  UserRoundCheck,
  Users,
  Wrench,
} from 'lucide-react-native';
import { DIAS_PRUEBA } from '@/datos/registro-profesional';
import type { TipoArea, TipoProfesional } from '../para-profesionales';

export interface Beneficio {
  icono: LucideIcon;
  titulo: string;
  texto: string;
}

export interface Paso {
  icono: LucideIcon;
  titulo: string;
  texto: string;
}

export interface Pregunta {
  pregunta: string;
  respuesta: string;
}

export interface AreaProfesional {
  tipo: TipoArea;
  /** Aún no abre: la página la presenta y recoge interesados, sin planes ni directorio. */
  pronto?: boolean;
  icono: LucideIcon;
  /** Lavado de la portada (índice de `lavados`). */
  lavado: number;
  /** Nombre de la línea de Sanu para esta área: «Sanu Pro», «Sanu Farma»… */
  marca: string;
  /** «Profesionales de salud», «Clínicas»…: para frases como «planes para clínicas». */
  nombre: string;
  etiqueta: string;
  titular: string;
  /** Parte del titular que se pinta en el color de acento. */
  destacado: string;
  entradilla: string;
  resumen: string;
  beneficios: Beneficio[];
  pasos: Paso[];
  preguntas: Pregunta[];
  /** Campo propio del formulario: especialidad o nombre del establecimiento. */
  campo: { etiqueta: string; ejemplo: string };
}

/**
 * Páginas de cada área profesional. Solo cuentan lo que la plataforma hace (docs/proyecto.md);
 * los precios van aparte, en la página de planes.
 */
const PRECIOS: Pregunta = {
  pregunta: '¿Cuánto cuesta?',
  respuesta:
    'Los precios se publicarán en la página de planes.',
};

export const AREAS: Record<TipoArea, AreaProfesional> = {
  medico: {
    tipo: 'medico',
    icono: Stethoscope,
    lavado: 0,
    marca: 'Sanu Pro',
    nombre: 'Profesionales de salud',
    etiqueta: 'Médicos, terapeutas y enfermería',
    titular: 'Tu consulta, ordenada y a la vista de tus pacientes.',
    destacado: 'a la vista de tus pacientes.',
    entradilla:
      'Publica tu perfil con tus consultorios o tu zona a domicilio, y tus horarios. Tus pacientes ven tus horas libres y reservan al instante; si te surge algo, propones otra hora o cancelas.',
    resumen: 'Tu agenda, tus horarios y las solicitudes de tus pacientes en un solo lugar.',
    beneficios: [
      {
        icono: Search,
        titulo: 'Perfil en el directorio y el mapa',
        texto: 'Tus especialidades, tus consultorios con dirección y chincheta, y el precio de la consulta en dólares y en bolívares a la tasa del BCV.',
      },
      {
        icono: CalendarClock,
        titulo: 'Reservas al instante, cambios cuando los necesites',
        texto: 'Tus horas libres se reservan y quedan confirmadas al momento. Si te surge algo, propones otra hora y el paciente conserva la suya hasta aceptarla.',
      },
      {
        icono: Building2,
        titulo: 'Varios consultorios, una agenda',
        texto: 'Atiende en tu consultorio y en una clínica sin cruces: nunca tendrás dos citas a la misma hora en sitios distintos.',
      },
      {
        icono: CalendarRange,
        titulo: 'Agenda del día y de la semana',
        texto: 'Filtra por consultorio, marca cada cita como atendida o no asistió y cancela con motivo cuando haga falta.',
      },
      {
        icono: Bell,
        titulo: 'Avisos de cada cambio',
        texto: 'Te avisamos de cada cita nueva, de las solicitudes por responder y de las cancelaciones. El paciente recibe los suyos.',
      },
      {
        icono: LockKeyhole,
        titulo: 'Historial clínico privado (próximamente)',
        texto: 'Llegará pronto: tus notas de cada consulta, guardadas cifradas y solo para ti. Ni el equipo de Sanu tendrá acceso.',
      },
    ],
    pasos: [
      { icono: Send, titulo: 'Crea tu cuenta', texto: 'Con tus datos, tu número de registro y una foto de tu carnet o título.' },
      { icono: ShieldCheck, titulo: 'Verificamos tu registro', texto: 'Lo comprobamos antes de publicar tu perfil, y te avisamos en tu bandeja.' },
      { icono: CalendarClock, titulo: 'Configura tus horarios', texto: 'Tus consultorios y los bloques de horas en que atiendes.' },
      { icono: UserRoundCheck, titulo: 'Recibe a tus pacientes', texto: 'Reservan desde la web o la app y llegan con la ruta.' },
    ],
    preguntas: [
      PRECIOS,
      {
        pregunta: '¿Cuánto tarda la aprobación?',
        respuesta: `Normalmente uno o dos días hábiles. Al aprobarte, tu perfil se publica con ${DIAS_PRUEBA} días de prueba gratis.`,
      },
      {
        pregunta: '¿Cómo se paga la suscripción?',
        respuesta: 'Por Pago Móvil, transferencia, Zelle o en efectivo, en bolívares o en dólares.',
      },
      {
        pregunta: '¿Qué pasa si no renuevo?',
        respuesta:
          'Tu perfil deja de aparecer y no recibe reservas nuevas. Conservas tus citas confirmadas, tus solicitudes pendientes siguen su curso y no pierdes tus datos.',
      },
      {
        pregunta: '¿Puede un paciente cancelar a última hora?',
        respuesta:
          'Puede cancelar hasta 2 horas antes. Después ya no; si no acude, marcas la cita como «no asistió».',
      },
      {
        pregunta: '¿Puedo atender en una clínica y en mi consultorio?',
        respuesta: 'Sí. Añades cada consultorio con su horario y la agenda evita que se crucen.',
      },
      {
        pregunta: '¿Sirve si soy fisioterapeuta, terapeuta ocupacional o enfermero?',
        respuesta:
          'Sí. Publicas tu perfil con tu profesión y tus servicios, con la misma agenda y las mismas reservas, en tu consultorio, a domicilio o en ambos.',
      },
    ],
    campo: { etiqueta: 'Profesión y especialidad', ejemplo: 'Por ejemplo: Fisioterapia deportiva o Pediatría' },
  },

  clinica: {
    tipo: 'clinica',
    icono: Hospital,
    lavado: 3,
    marca: 'Sanu Clínica',
    nombre: 'Clínicas',
    etiqueta: 'Para clínicas',
    titular: 'Todas tus sedes y tus médicos en un mismo lugar.',
    destacado: 'en un mismo lugar.',
    entradilla:
      'Tu clínica tiene su propia ficha en el directorio: sus sedes en el mapa, los médicos que atienden en cada una y el contacto directo. Los pacientes reservan con cada médico en su horario.',
    resumen: 'Tus sedes, tus médicos y tus servicios en el directorio.',
    beneficios: [
      {
        icono: Hospital,
        titulo: 'Ficha propia de la clínica',
        texto: 'Con tu logo, una descripción de tus servicios, teléfono y WhatsApp.',
      },
      {
        icono: MapPinned,
        titulo: 'Tus sedes en el mapa',
        texto: 'Cada sede con su dirección y su chincheta, aunque estén en ciudades distintas.',
      },
      {
        icono: Users,
        titulo: 'Tus médicos, juntos',
        texto: 'La ficha muestra a los médicos que atienden en tus sedes, con su especialidad y su próxima hora libre.',
      },
      {
        icono: CalendarClock,
        titulo: 'Reservas sin llamadas',
        texto: 'El paciente elige médico y hora desde la web o la app. Cada médico lleva su propia agenda.',
      },
      {
        icono: Navigation,
        titulo: 'Cómo llegar',
        texto: 'Un toque abre la ruta en Google Maps o Waze hasta la sede elegida.',
      },
      {
        icono: DollarSign,
        titulo: 'Precios claros',
        texto: 'El precio de cada consulta en dólares y en bolívares a la tasa del BCV.',
      },
    ],
    pasos: [
      { icono: Send, titulo: 'Envía tu solicitud', texto: 'Con el nombre de la clínica y la ciudad. Te respondemos por correo.' },
      { icono: ShieldCheck, titulo: 'Verificamos la clínica', texto: 'Antes de publicarla en el directorio.' },
      { icono: Building2, titulo: 'Añadimos sedes y médicos', texto: 'Cada sede con su dirección y cada médico con su horario.' },
      { icono: Search, titulo: 'Apareces en el directorio', texto: 'Los pacientes encuentran tu clínica y reservan.' },
    ],
    preguntas: [
      PRECIOS,
      {
        pregunta: '¿Cada médico necesita su propia cuenta?',
        respuesta: 'Sí. Cada médico gestiona su agenda; la clínica los agrupa en su ficha.',
      },
      {
        pregunta: '¿Puedo tener sedes en varias ciudades?',
        respuesta: 'Sí. Cada sede aparece en el mapa de su ciudad.',
      },
      {
        pregunta: '¿La clínica ve el historial de los pacientes?',
        respuesta:
          'No. Cuando llegue el historial clínico, las notas serán de cada médico y solo ese médico podrá leerlas. Así protegeremos los datos de salud de tus pacientes.',
      },
    ],
    campo: { etiqueta: 'Nombre de la clínica', ejemplo: 'Por ejemplo: Centro Médico Los Cedros' },
  },

  farmacia: {
    tipo: 'farmacia',
    icono: Pill,
    lavado: 1,
    marca: 'Sanu Farma',
    nombre: 'Farmacias',
    etiqueta: 'Para farmacias',
    titular: 'Que te encuentren cuando más te necesitan.',
    destacado: 'cuando más te necesitan.',
    entradilla:
      'Tu farmacia en el directorio y en el mapa, con horario, dirección y contacto. Quien busca una farmacia cerca ve que estás abierta y llega con la ruta.',
    resumen: 'Tu dirección, tu horario y la ruta para que te encuentren.',
    beneficios: [
      {
        icono: Pill,
        titulo: 'Ficha en el directorio',
        texto: 'Con tu logo, una descripción y tus servicios, junto a médicos, clínicas y laboratorios.',
      },
      {
        icono: MapPin,
        titulo: 'En el mapa, cerca de quien busca',
        texto: 'Apareces en el mapa de tu ciudad, ordenada por cercanía a quien te busca.',
      },
      {
        icono: Clock,
        titulo: 'Tu horario a la vista',
        texto: 'De lunes a domingo, 24 horas o por turnos: el paciente sabe antes de salir si estás abierta.',
      },
      {
        icono: MessageCircle,
        titulo: 'Contacto directo',
        texto: 'Teléfono y WhatsApp en tu ficha para que te pregunten por un medicamento.',
      },
      {
        icono: Navigation,
        titulo: 'Cómo llegar',
        texto: 'Un toque abre la ruta en Google Maps o Waze hasta tu puerta.',
      },
      {
        icono: Search,
        titulo: 'Búsqueda por ciudad y zona',
        texto: 'Te encuentran al filtrar por estado y ciudad o al buscar por tu nombre.',
      },
    ],
    pasos: [
      { icono: Send, titulo: 'Envía tu solicitud', texto: 'Con el nombre de la farmacia y la ciudad.' },
      { icono: ShieldCheck, titulo: 'Verificamos la farmacia', texto: 'Antes de publicarla en el directorio.' },
      { icono: ClipboardList, titulo: 'Completamos tu ficha', texto: 'Dirección, chincheta, horario y contacto.' },
      { icono: MapPin, titulo: 'Te encuentran', texto: 'En el directorio, en el mapa y con la ruta.' },
    ],
    preguntas: [
      PRECIOS,
      {
        pregunta: '¿Se venden medicamentos por Sanu?',
        respuesta: 'No. Sanu no vende medicamentos: el paciente te contacta o va a tu farmacia.',
      },
      {
        pregunta: '¿Y si tengo varias sucursales?',
        respuesta: 'Cada sucursal tiene su ficha y su punto en el mapa.',
      },
      {
        pregunta: '¿Puedo cambiar mi horario?',
        respuesta: 'Sí. Nos lo indicas y lo actualizamos en tu ficha.',
      },
    ],
    campo: { etiqueta: 'Nombre de la farmacia', ejemplo: 'Por ejemplo: Farmacia La Ceiba' },
  },

  laboratorio: {
    tipo: 'laboratorio',
    icono: FlaskConical,
    lavado: 2,
    marca: 'Sanu Lab',
    nombre: 'Laboratorios e imagen',
    etiqueta: 'Laboratorios, rayos X y ecografía',
    titular: 'Tu centro, a un toque de quien lo busca.',
    destacado: 'a un toque de quien lo busca.',
    entradilla:
      'Publica tu ficha con horario, dirección y contacto. Cuando un médico pide análisis o una radiografía, el paciente encuentra tu centro cerca y llega con la ruta.',
    resumen: 'Tu ficha con horario, contacto y cómo llegar.',
    beneficios: [
      {
        icono: FlaskConical,
        titulo: 'Ficha en el directorio',
        texto: 'Con tu logo y una descripción de los análisis y pruebas que haces.',
      },
      {
        icono: MapPin,
        titulo: 'En el mapa de tu ciudad',
        texto: 'El paciente ve los laboratorios cercanos y elige el que le queda mejor.',
      },
      {
        icono: Clock,
        titulo: 'Horario de atención',
        texto: 'Incluido el horario de toma de muestras, para que nadie llegue tarde.',
      },
      {
        icono: MessageCircle,
        titulo: 'Contacto directo',
        texto: 'Teléfono y WhatsApp para preguntar por preparación, precios o resultados.',
      },
      {
        icono: Navigation,
        titulo: 'Cómo llegar',
        texto: 'Un toque abre la ruta en Google Maps o Waze.',
      },
      {
        icono: BookUser,
        titulo: 'Junto a los médicos',
        texto: 'En el mismo directorio donde el paciente busca a su médico.',
      },
    ],
    pasos: [
      { icono: Send, titulo: 'Envía tu solicitud', texto: 'Con el nombre del laboratorio y la ciudad.' },
      { icono: ShieldCheck, titulo: 'Verificamos el laboratorio', texto: 'Antes de publicarlo en el directorio.' },
      { icono: ClipboardList, titulo: 'Completamos tu ficha', texto: 'Dirección, chincheta, horario y contacto.' },
      { icono: MapPin, titulo: 'Te encuentran', texto: 'En el directorio, en el mapa y con la ruta.' },
    ],
    preguntas: [
      PRECIOS,
      {
        pregunta: '¿Puedo entregar resultados por Sanu?',
        respuesta: 'Todavía no. Por ahora Sanu publica tu ficha para que los pacientes te encuentren y te contacten.',
      },
      {
        pregunta: '¿El paciente reserva la toma de muestras?',
        respuesta: 'Por ahora no: te contacta por teléfono o WhatsApp, o va directamente.',
      },
      {
        pregunta: '¿Y si tengo varias sedes?',
        respuesta: 'Cada sede tiene su ficha y su punto en el mapa.',
      },
    ],
    campo: { etiqueta: 'Nombre del laboratorio', ejemplo: 'Por ejemplo: Laboratorio Clínico El Samán' },
  },
  traslados: {
    tipo: 'traslados',
    icono: Ambulance,
    lavado: 4,
    marca: 'Sanu Traslados',
    nombre: 'Traslados',
    etiqueta: 'Ambulancias y paramédicos',
    titular: 'Cada traslado, con quien está más cerca.',
    destacado: 'con quien está más cerca.',
    entradilla:
      'Recibe las solicitudes de traslado de pacientes y clínicas de tu zona, envía tu presupuesto y coordina la recogida. Como paramédico independiente o como empresa.',
    resumen: 'Las solicitudes de tu zona y tus presupuestos en un solo lugar.',
    beneficios: [
      {
        icono: MapPinned,
        titulo: 'Solicitudes de tu zona',
        texto: 'Te llegan los traslados que salen del área que cubres, con el origen, el destino, el día y el tipo de traslado.',
      },
      {
        icono: DollarSign,
        titulo: 'Tu presupuesto, tu precio',
        texto: 'Respondes con tu precio, en dólares o en bolívares, y lo que incluye. Quien pide el traslado compara y elige.',
      },
      {
        icono: CalendarClock,
        titulo: 'Traslados programados',
        texto: 'Altas, consultas, diálisis, estudios y traslados entre clínicas. Las emergencias siguen yendo a los servicios de emergencia.',
      },
      {
        icono: Navigation,
        titulo: 'Recogida sin vueltas',
        texto: 'Cuando te eligen, recibes la dirección de recogida, la ruta en tu app de mapas y el teléfono de quien te espera.',
      },
      {
        icono: Users,
        titulo: 'Independiente o empresa',
        texto: 'Paramédico por tu cuenta o empresa con varias unidades: una cuenta recibe las solicitudes de toda tu zona.',
      },
      {
        icono: ShieldCheck,
        titulo: 'Perfil verificado',
        texto: 'Comprobamos tus credenciales y los papeles de tus unidades antes de publicarte: quien te contrata sabe con quién trata.',
      },
    ],
    pasos: [
      { icono: Send, titulo: 'Crea tu cuenta', texto: 'Tus datos, tu RIF y la zona que cubres: desde dónde sales y hasta dónde llegas.' },
      { icono: ShieldCheck, titulo: 'Verificamos tu servicio', texto: 'Tu RIF y tus credenciales como paramédico o empresa de traslados.' },
      { icono: MapPinned, titulo: 'Recibe solicitudes', texto: `Te avisamos de cada traslado de tu zona. Los primeros ${DIAS_PRUEBA} días son gratis.` },
      { icono: Ambulance, titulo: 'Envía tu presupuesto', texto: 'Si te eligen, recibes el contacto y coordinas el traslado.' },
    ],
    preguntas: [
      {
        pregunta: '¿Sanu cobra por cada traslado?',
        respuesta: 'No. Lo que acuerdas con quien te elige es entre ustedes: Sanu no cobra comisión por el servicio.',
      },
      {
        pregunta: '¿Sirve para emergencias?',
        respuesta:
          'No. Sanu Traslados es para traslados programados o no urgentes. Ante una emergencia hay que llamar a los servicios de emergencia.',
      },
      {
        pregunta: '¿Puedo usarlo si trabajo por mi cuenta?',
        respuesta: 'Sí. Está pensado tanto para paramédicos independientes como para empresas con varias unidades.',
      },
      {
        pregunta: '¿Cuánto cuesta?',
        respuesta: `Empiezas con ${DIAS_PRUEBA} días gratis desde que aprobamos tu cuenta. Antes de que terminen te contamos el precio de la suscripción.`,
      },
    ],
    campo: { etiqueta: 'Nombre del servicio o de la empresa', ejemplo: 'Por ejemplo: Traslados Médicos El Ávila' },
  },

  tecnica: {
    tipo: 'tecnica',
    icono: Wrench,
    lavado: 3,
    marca: 'Sanu Técnica',
    nombre: 'Ingeniería biomédica',
    etiqueta: 'Mantenimiento de equipos médicos',
    titular: 'Que ningún equipo se quede parado.',
    destacado: 'se quede parado.',
    entradilla:
      'Clínicas, consultorios y laboratorios piden mantenimiento, reparación o calibración de sus equipos. Tú ves las solicitudes de tu zona, envías tu presupuesto y, si te eligen, coordinas el servicio.',
    resumen: 'Las solicitudes de servicio de tu zona y tus presupuestos en un solo lugar.',
    beneficios: [
      {
        icono: ClipboardList,
        titulo: 'Solicitudes de tu zona',
        texto: 'Rayos X, ecógrafos, monitores, autoclaves, equipos de laboratorio u odontología: cada solicitud dice el tipo de equipo y la falla.',
      },
      {
        icono: DollarSign,
        titulo: 'Presupuestos claros',
        texto: 'Envías tu precio, en dólares o en bolívares, y lo que incluye. La clínica compara y elige.',
      },
      {
        icono: Bell,
        titulo: 'Avisos al momento',
        texto: 'Te avisamos en tu bandeja de cada solicitud nueva de tu zona y cuando eligen tu presupuesto.',
      },
      {
        icono: Navigation,
        titulo: 'Contacto directo',
        texto: 'Al elegirte, recibes la dirección del equipo, la ruta en tu app de mapas y el teléfono de quien lo pidió.',
      },
      {
        icono: DollarSign,
        titulo: 'Sin comisiones',
        texto: 'Lo que acuerdas con la clínica es entre ustedes: Sanu no cobra por el servicio.',
      },
      {
        icono: Building2,
        titulo: 'Independiente o empresa',
        texto: 'Trabaja por tu cuenta o con tu equipo técnico, con tu perfil verificado ante las clínicas de Sanu.',
      },
    ],
    pasos: [
      { icono: Send, titulo: 'Crea tu cuenta', texto: 'Tus datos, tu RIF, los equipos que atiendes y la zona donde trabajas.' },
      { icono: ShieldCheck, titulo: 'Verificamos tu perfil', texto: 'Tu RIF y tu título o tus certificaciones.' },
      { icono: MapPinned, titulo: 'Recibe solicitudes', texto: `Te avisamos de cada solicitud de tu zona. Los primeros ${DIAS_PRUEBA} días son gratis.` },
      { icono: Wrench, titulo: 'Envía tu presupuesto', texto: 'Si te eligen, recibes el contacto y coordinas el servicio.' },
    ],
    preguntas: [
      {
        pregunta: '¿Sanu cobra por cada servicio?',
        respuesta: 'No. Lo que acuerdas con quien te elige es entre ustedes: Sanu no cobra comisión por el servicio.',
      },
      {
        pregunta: '¿Qué tipo de equipos?',
        respuesta:
          'Equipos de imagen, monitoreo, esterilización, laboratorio, odontología y rehabilitación, entre otros. Tú eliges en cuáles trabajas.',
      },
      {
        pregunta: '¿Quién publica las solicitudes?',
        respuesta: 'Las clínicas, consultorios, laboratorios y centros de imagen que ya están en Sanu, y otros que se sumen.',
      },
      {
        pregunta: '¿Cuánto cuesta?',
        respuesta: `Empiezas con ${DIAS_PRUEBA} días gratis desde que aprobamos tu cuenta. Antes de que terminen te contamos el precio de la suscripción.`,
      },
    ],
    campo: { etiqueta: 'Nombre o empresa', ejemplo: 'Por ejemplo: Servicios Biomédicos del Centro' },
  },
};

/** Las áreas con planes y precios (la página de planes). */
export const ORDEN_AREAS: TipoProfesional[] = ['medico', 'clinica', 'farmacia', 'laboratorio'];
/** Todas las áreas con página propia, también las que aún no abren. */
export const ORDEN_TODAS: TipoArea[] = [...ORDEN_AREAS, 'traslados', 'tecnica'];

export const esTipoProfesional = (t: unknown): t is TipoProfesional =>
  typeof t === 'string' && (ORDEN_AREAS as string[]).includes(t);

export const esTipoArea = (t: unknown): t is TipoArea => typeof t === 'string' && (ORDEN_TODAS as string[]).includes(t);
