/**
 * Resumen profesional de los médicos de prueba (habilidades, formación, idiomas y experiencia).
 * Sale de la especialidad y del número del médico, sin azar, para que cada ficha de prueba se vea completa.
 */

const HABILIDADES: Record<string, string[]> = {
  'Medicina general': ['Chequeos preventivos', 'Control de tensión arterial', 'Diabetes', 'Certificados médicos', 'Vacunación', 'Atención a adultos mayores'],
  Pediatría: ['Control del niño sano', 'Vacunación infantil', 'Lactancia materna', 'Asma infantil', 'Desarrollo y crecimiento', 'Alergias'],
  Cardiología: ['Electrocardiograma', 'Hipertensión arterial', 'Ecocardiograma', 'Riesgo cardiovascular', 'Arritmias', 'Evaluación preoperatoria'],
  'Ginecología y obstetricia': ['Control prenatal', 'Citología', 'Ecografía obstétrica', 'Planificación familiar', 'Menopausia', 'Colposcopia'],
  Dermatología: ['Acné', 'Revisión de lunares', 'Dermatitis', 'Caída del cabello', 'Psoriasis', 'Dermatoscopia'],
  Traumatología: ['Lesiones deportivas', 'Dolor de rodilla', 'Fracturas', 'Columna', 'Infiltraciones', 'Artrosis'],
  Oftalmología: ['Fondo de ojo', 'Glaucoma', 'Cataratas', 'Medida de la vista', 'Ojo seco', 'Retina'],
  Psicología: ['Ansiedad', 'Terapia de pareja', 'Duelo', 'Terapia cognitivo-conductual', 'Adolescentes', 'Estrés laboral'],
  Psiquiatría: ['Depresión', 'Trastornos del sueño', 'Ansiedad', 'TDAH en adultos', 'Trastorno bipolar'],
  Odontología: ['Limpieza dental', 'Ortodoncia', 'Blanqueamiento', 'Endodoncia', 'Odontopediatría', 'Prótesis'],
};
/** Habilidades de las profesiones de la propuesta v3: sustituyen a las generales, que son de médico. */
const POR_PROFESION: Record<string, { grado: string; habilidades: string[] }> = {
  Fisio: {
    grado: 'Licenciatura en Fisioterapia',
    habilidades: ['Dolor de espalda', 'Lesiones deportivas', 'Rehabilitación postoperatoria', 'Electroterapia', 'Ejercicio terapéutico', 'Masoterapia'],
  },
  Terapeuta: {
    grado: 'Licenciatura en Terapia Ocupacional',
    habilidades: ['Autonomía en casa', 'Integración sensorial', 'Motricidad fina', 'Adaptación del hogar', 'Estimulación cognitiva', 'Férulas de mano'],
  },
  'Técnic': {
    grado: 'TSU en Radiología e Imagenología',
    habilidades: ['Radiografía digital', 'Equipo portátil a domicilio', 'Protección radiológica', 'Ecografía', 'Posicionamiento del paciente', 'Entrega de imágenes en línea'],
  },
  Enfermer: {
    grado: 'Licenciatura en Enfermería',
    habilidades: ['Curas de heridas', 'Inyecciones', 'Colocación de vías', 'Control de tensión y glucosa', 'Cuidado de sondas', 'Acompañamiento de adultos mayores'],
  },
};
const GENERALES = ['Diagnóstico y tratamiento', 'Seguimiento de casos crónicos', 'Segunda opinión', 'Interpretación de exámenes'];

const UNIVERSIDADES = [
  'Universidad Central de Venezuela',
  'Universidad del Zulia',
  'Universidad de Carabobo',
  'Universidad de Los Andes',
  'Universidad Centroccidental Lisandro Alvarado',
];

export interface ResumenDemo {
  habilidades: string[];
  idiomas: string[];
  formacion: { titulo: string; institucion: string; anio: number | null }[];
  ejerceDesde: number;
}

export function resumenDemo(especialidad: string, n: number, profesion: string): ResumenDemo {
  const otra = Object.entries(POR_PROFESION).find(([prefijo]) => profesion.startsWith(prefijo))?.[1];
  const propias = HABILIDADES[especialidad] ?? [];
  const lista = otra ? [especialidad, ...otra.habilidades] : [...propias, ...GENERALES];
  const cuantas = 4 + (n % 3);
  const habilidades = Array.from({ length: cuantas }, (_, i) => lista[(n + i) % lista.length]).filter((h, i, a) => a.indexOf(h) === i);
  const ejerceDesde = 1994 + (n % 26);
  const grado = otra
    ? otra.grado
    : profesion.startsWith('Psic') ? 'Licenciatura en Psicología' : profesion.startsWith('Odont') ? 'Odontología' : 'Médico cirujano';
  const formacion = [
    { titulo: grado, institucion: UNIVERSIDADES[n % UNIVERSIDADES.length], anio: ejerceDesde - 1 },
    ...(especialidad !== 'Medicina general' && grado === 'Médico cirujano'
      ? [{ titulo: `Especialización en ${especialidad}`, institucion: UNIVERSIDADES[(n + 2) % UNIVERSIDADES.length], anio: ejerceDesde + 4 }]
      : []),
  ];
  const idiomas = n % 3 === 0 ? ['Español', 'Inglés'] : n % 7 === 0 ? ['Español', 'Portugués'] : ['Español'];
  return { habilidades, idiomas, formacion, ejerceDesde };
}
