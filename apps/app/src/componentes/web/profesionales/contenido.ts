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
      'Publica tu perfil y tus horarios. Tus pacientes reservan al instante.',
    resumen: 'Tu agenda y tus pacientes en un solo lugar.',
    beneficios: [
      {
        icono: Search,
        titulo: 'Perfil en el directorio y el mapa',
        texto: 'Con tus consultorios y tus precios en dólares y en bolívares a la tasa del BCV.',
      },
      {
        icono: CalendarClock,
        titulo: 'Reservas al instante, cambios cuando los necesites',
        texto: 'Si te surge algo, propones otra hora.',
      },
      {
        icono: Building2,
        titulo: 'Varios consultorios, una agenda',
        texto: 'Nunca dos citas a la misma hora.',
      },
      {
        icono: CalendarRange,
        titulo: 'Agenda del día y de la semana',
        texto: 'Todas tus citas, por consultorio.',
      },
      {
        icono: Bell,
        titulo: 'Avisos de cada cambio',
        texto: 'De citas nuevas, cambios y cancelaciones.',
      },
      {
        icono: LockKeyhole,
        titulo: 'Historial clínico privado (próximamente)',
        texto: 'Llegará pronto: tus notas, cifradas y solo para ti.',
      },
    ],
    pasos: [
      { icono: Send, titulo: 'Crea tu cuenta', texto: 'Con una foto de tu carnet o título.' },
      { icono: ShieldCheck, titulo: 'Verificamos tu registro', texto: 'Lo comprobamos y te avisamos.' },
      { icono: CalendarClock, titulo: 'Configura tus horarios', texto: 'Dónde y cuándo atiendes.' },
      { icono: UserRoundCheck, titulo: 'Recibe a tus pacientes', texto: 'Reservan desde la web o la app.' },
    ],
    preguntas: [
      PRECIOS,
      {
        pregunta: '¿Cuánto tarda la aprobación?',
        respuesta: `Uno o dos días hábiles. Empiezas con ${DIAS_PRUEBA} días gratis.`,
      },
      {
        pregunta: '¿Cómo se paga la suscripción?',
        respuesta: 'Pago Móvil, transferencia, Zelle o efectivo.',
      },
      {
        pregunta: '¿Qué pasa si no renuevo?',
        respuesta:
          'Tu perfil deja de aparecer. Conservas tus citas y tus datos.',
      },
      {
        pregunta: '¿Puede un paciente cancelar a última hora?',
        respuesta:
          'No. Solo hasta 2 horas antes.',
      },
      {
        pregunta: '¿Puedo atender en una clínica y en mi consultorio?',
        respuesta: 'Sí, cada uno con su horario.',
      },
      {
        pregunta: '¿Sirve si soy fisioterapeuta, terapeuta ocupacional o enfermero?',
        respuesta:
          'Sí, en consultorio, a domicilio o en ambos.',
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
      'Tus sedes en el mapa, con sus médicos y sus horas libres.',
    resumen: 'Tus sedes y tus médicos.',
    beneficios: [
      {
        icono: Hospital,
        titulo: 'Ficha propia de la clínica',
        texto: 'Con tu logo, teléfono y WhatsApp.',
      },
      {
        icono: MapPinned,
        titulo: 'Tus sedes en el mapa',
        texto: 'Todas, aunque estén en ciudades distintas.',
      },
      {
        icono: Users,
        titulo: 'Tus médicos, juntos',
        texto: 'Con su especialidad y su próxima hora libre.',
      },
      {
        icono: CalendarClock,
        titulo: 'Reservas sin llamadas',
        texto: 'Cada médico lleva su propia agenda.',
      },
      {
        icono: Navigation,
        titulo: 'Cómo llegar',
        texto: 'En Google Maps o Waze.',
      },
      {
        icono: DollarSign,
        titulo: 'Precios claros',
        texto: 'El precio de cada consulta en dólares y en bolívares a la tasa del BCV.',
      },
    ],
    pasos: [
      { icono: Send, titulo: 'Envía tu solicitud', texto: 'Con el nombre de la clínica y la ciudad.' },
      { icono: ShieldCheck, titulo: 'Verificamos la clínica', texto: 'Antes de publicarla en el directorio.' },
      { icono: Building2, titulo: 'Añadimos sedes y médicos', texto: 'Cada médico con su horario.' },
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
          'No. Las notas serán solo de cada médico.',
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
      'Que te encuentren en el mapa y sepan si estás abierta.',
    resumen: 'Tu dirección y tu horario.',
    beneficios: [
      {
        icono: Pill,
        titulo: 'Ficha en el directorio',
        texto: 'Con tu logo, tu descripción y tus servicios.',
      },
      {
        icono: MapPin,
        titulo: 'En el mapa, cerca de quien busca',
        texto: 'Apareces en el mapa de tu ciudad.',
      },
      {
        icono: Clock,
        titulo: 'Tu horario a la vista',
        texto: 'El paciente sabe antes de salir si estás abierta.',
      },
      {
        icono: MessageCircle,
        titulo: 'Contacto directo',
        texto: 'Teléfono y WhatsApp en tu ficha.',
      },
      {
        icono: Navigation,
        titulo: 'Cómo llegar',
        texto: 'En Google Maps o Waze.',
      },
      {
        icono: Search,
        titulo: 'Búsqueda por ciudad y zona',
        texto: 'Por ciudad o por tu nombre.',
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
        respuesta: 'No. El paciente te contacta o va a tu farmacia.',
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
      'Que te encuentren cerca y lleguen con la ruta.',
    resumen: 'Tu ficha con horario, contacto y cómo llegar.',
    beneficios: [
      {
        icono: FlaskConical,
        titulo: 'Ficha en el directorio',
        texto: 'Con tu logo y las pruebas que haces.',
      },
      {
        icono: MapPin,
        titulo: 'En el mapa de tu ciudad',
        texto: 'El paciente elige el más cercano.',
      },
      {
        icono: Clock,
        titulo: 'Horario de atención',
        texto: 'Incluida la toma de muestras.',
      },
      {
        icono: MessageCircle,
        titulo: 'Contacto directo',
        texto: 'Teléfono y WhatsApp en tu ficha.',
      },
      {
        icono: Navigation,
        titulo: 'Cómo llegar',
        texto: 'Un toque abre la ruta en Google Maps o Waze.',
      },
      {
        icono: BookUser,
        titulo: 'Junto a los médicos',
        texto: 'En el mismo directorio.',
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
        respuesta: 'Todavía no. Por ahora publicamos tu ficha.',
      },
      {
        pregunta: '¿El paciente reserva la toma de muestras?',
        respuesta: 'Por ahora no. Te contacta o va directamente.',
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
      'Recibe solicitudes de traslado de tu zona y envía tu presupuesto.',
    resumen: 'Solicitudes y presupuestos en un solo lugar.',
    beneficios: [
      {
        icono: MapPinned,
        titulo: 'Solicitudes de tu zona',
        texto: 'Con el origen, el destino y el día.',
      },
      {
        icono: DollarSign,
        titulo: 'Tu presupuesto, tu precio',
        texto: 'Tú pones el precio.',
      },
      {
        icono: CalendarClock,
        titulo: 'Traslados programados',
        texto: 'Altas, consultas, diálisis y estudios. No emergencias.',
      },
      {
        icono: Navigation,
        titulo: 'Recogida sin vueltas',
        texto: 'Con la dirección, la ruta y el teléfono.',
      },
      {
        icono: Users,
        titulo: 'Independiente o empresa',
        texto: 'Una sola cuenta para toda tu zona.',
      },
      {
        icono: ShieldCheck,
        titulo: 'Perfil verificado',
        texto: 'Comprobamos tus credenciales antes de publicarte.',
      },
    ],
    pasos: [
      { icono: Send, titulo: 'Crea tu cuenta', texto: 'Tus datos, tu RIF y la zona que cubres.' },
      { icono: ShieldCheck, titulo: 'Verificamos tu servicio', texto: 'Tu RIF y tus credenciales.' },
      { icono: MapPinned, titulo: 'Recibe solicitudes', texto: `Los primeros ${DIAS_PRUEBA} días son gratis.` },
      { icono: Ambulance, titulo: 'Envía tu presupuesto', texto: 'Si te eligen, recibes el contacto.' },
    ],
    preguntas: [
      {
        pregunta: '¿Sanu cobra por cada traslado?',
        respuesta: 'No. Sanu no cobra comisión.',
      },
      {
        pregunta: '¿Sirve para emergencias?',
        respuesta:
          'No, solo traslados programados. Ante una emergencia, llama al 911.',
      },
      {
        pregunta: '¿Puedo usarlo si trabajo por mi cuenta?',
        respuesta: 'Sí, igual que las empresas.',
      },
      {
        pregunta: '¿Cuánto cuesta?',
        respuesta: `Empiezas con ${DIAS_PRUEBA} días gratis. Antes de que terminen te contamos el precio.`,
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
      'Recibe solicitudes de mantenimiento de tu zona y envía tu presupuesto.',
    resumen: 'Solicitudes y presupuestos en un solo lugar.',
    beneficios: [
      {
        icono: ClipboardList,
        titulo: 'Solicitudes de tu zona',
        texto: 'Con el tipo de equipo y la falla.',
      },
      {
        icono: DollarSign,
        titulo: 'Presupuestos claros',
        texto: 'Tú pones el precio.',
      },
      {
        icono: Bell,
        titulo: 'Avisos al momento',
        texto: 'De cada solicitud nueva y cuando te eligen.',
      },
      {
        icono: Navigation,
        titulo: 'Contacto directo',
        texto: 'Con la dirección, la ruta y el teléfono.',
      },
      {
        icono: DollarSign,
        titulo: 'Sin comisiones',
        texto: 'Sanu no cobra por el servicio.',
      },
      {
        icono: Building2,
        titulo: 'Independiente o empresa',
        texto: 'Con tu perfil verificado.',
      },
    ],
    pasos: [
      { icono: Send, titulo: 'Crea tu cuenta', texto: 'Tu RIF, los equipos que atiendes y tu zona.' },
      { icono: ShieldCheck, titulo: 'Verificamos tu perfil', texto: 'Tu RIF y tu título o tus certificaciones.' },
      { icono: MapPinned, titulo: 'Recibe solicitudes', texto: `Los primeros ${DIAS_PRUEBA} días son gratis.` },
      { icono: Wrench, titulo: 'Envía tu presupuesto', texto: 'Si te eligen, recibes el contacto.' },
    ],
    preguntas: [
      {
        pregunta: '¿Sanu cobra por cada servicio?',
        respuesta: 'No. Sanu no cobra comisión.',
      },
      {
        pregunta: '¿Qué tipo de equipos?',
        respuesta:
          'Imagen, monitoreo, laboratorio, odontología y más. Tú eliges.',
      },
      {
        pregunta: '¿Quién publica las solicitudes?',
        respuesta: 'Clínicas, consultorios y laboratorios de Sanu.',
      },
      {
        pregunta: '¿Cuánto cuesta?',
        respuesta: `Empiezas con ${DIAS_PRUEBA} días gratis. Antes de que terminen te contamos el precio.`,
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
