import {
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
} from 'lucide-react-native';
import type { TipoProfesional } from '../para-profesionales';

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
  tipo: TipoProfesional;
  icono: LucideIcon;
  /** Lavado de la portada (índice de `lavados`). */
  lavado: number;
  /** «Médicos», «Clínicas»…: para la miga de pan y los enlaces entre áreas. */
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

export const AREAS: Record<TipoProfesional, AreaProfesional> = {
  medico: {
    tipo: 'medico',
    icono: Stethoscope,
    lavado: 0,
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
        titulo: 'Historial clínico privado',
        texto: 'Tus notas de cada consulta se guardan cifradas. Solo tú las lees: ni el equipo de Sanu tiene acceso.',
      },
    ],
    pasos: [
      { icono: Send, titulo: 'Envía tu solicitud', texto: 'Con tus datos y tu especialidad. Te respondemos por correo.' },
      { icono: ShieldCheck, titulo: 'Verificamos tu registro', texto: 'Comprobamos tu registro profesional antes de publicar tu perfil.' },
      { icono: CalendarClock, titulo: 'Configura tus horarios', texto: 'Tus consultorios y los bloques de horas en que atiendes.' },
      { icono: UserRoundCheck, titulo: 'Recibe a tus pacientes', texto: 'Reservan desde la web o la app y llegan con la ruta.' },
    ],
    preguntas: [
      PRECIOS,
      {
        pregunta: '¿Cómo se paga la suscripción?',
        respuesta: 'Por Pago Móvil, transferencia, Zelle o en efectivo, en bolívares o en dólares.',
      },
      {
        pregunta: '¿Qué pasa si no renuevo?',
        respuesta:
          'Tu perfil deja de aparecer y no recibe reservas nuevas. Conservas tus citas confirmadas, tus solicitudes pendientes siguen su curso y no pierdes tu historial.',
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
          'Sí. Publicas tu perfil con tu profesión y tus servicios, con la misma agenda y las mismas reservas. Por ahora, las citas son en tu consultorio.',
      },
    ],
    campo: { etiqueta: 'Profesión y especialidad', ejemplo: 'Por ejemplo: Fisioterapia deportiva o Pediatría' },
  },

  clinica: {
    tipo: 'clinica',
    icono: Hospital,
    lavado: 3,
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
          'No. Las notas clínicas son de cada médico y solo ese médico las lee. Así protegemos los datos de salud de tus pacientes.',
      },
    ],
    campo: { etiqueta: 'Nombre de la clínica', ejemplo: 'Por ejemplo: Centro Médico Los Cedros' },
  },

  farmacia: {
    tipo: 'farmacia',
    icono: Pill,
    lavado: 1,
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
};

export const ORDEN_AREAS: TipoProfesional[] = ['medico', 'clinica', 'farmacia', 'laboratorio'];

export const esTipoProfesional = (t: unknown): t is TipoProfesional =>
  typeof t === 'string' && (ORDEN_AREAS as string[]).includes(t);
