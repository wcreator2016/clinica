/**
 * Guion del asistente en modo guiado (sin IA): respuestas fijas, opciones y una lectura sencilla de lo
 * que escribe el usuario por palabras clave. Nunca inventa datos: para médicos, horarios o precios
 * manda al directorio, que muestra lo que publica cada profesional.
 */

export type IdPaso =
  | 'inicio'
  | 'buscar'
  | 'mapa'
  | 'reservar'
  | 'cancelar'
  | 'cuenta'
  | 'profesional'
  | 'urgencia'
  | 'contacto'
  | 'no-entendi';

export type Opcion =
  | { tipo: 'paso'; etiqueta: string; paso: IdPaso }
  | { tipo: 'ir'; etiqueta: string; ruta: string }
  | { tipo: 'contacto'; etiqueta: string; motivo: MotivoContacto };

export type MotivoContacto = 'general' | 'profesional' | 'problema';

export interface Respuesta {
  textos: string[];
  opciones: Opcion[];
  /** Abre el formulario de contacto debajo de la respuesta. */
  formulario?: MotivoContacto;
}

const volver: Opcion = { tipo: 'paso', etiqueta: 'Volver al inicio', paso: 'inicio' };
const escribir: Opcion = { tipo: 'contacto', etiqueta: 'Escribir al equipo', motivo: 'general' };

export const pasos: Record<IdPaso, Respuesta> = {
  inicio: {
    textos: ['¡Hola! Soy el asistente de Sanu. Te ayudo a encontrar médicos, ver cómo llegar o reservar tu cita.', '¿Qué necesitas?'],
    opciones: [
      { tipo: 'paso', etiqueta: 'Buscar un médico', paso: 'buscar' },
      { tipo: 'paso', etiqueta: 'Ver qué hay cerca', paso: 'mapa' },
      { tipo: 'paso', etiqueta: 'Cómo reservar una cita', paso: 'reservar' },
      { tipo: 'paso', etiqueta: 'Cancelar o ver mis citas', paso: 'cancelar' },
      { tipo: 'paso', etiqueta: 'Soy profesional de la salud', paso: 'profesional' },
      { tipo: 'paso', etiqueta: 'Hablar con el equipo', paso: 'contacto' },
    ],
  },
  buscar: {
    textos: [
      'Escribe la especialidad o el nombre del médico (por ejemplo, «pediatría») y te llevo a los resultados.',
      'También puedes abrir el directorio y filtrar por especialidad y ciudad.',
    ],
    opciones: [
      { tipo: 'ir', etiqueta: 'Abrir el directorio de médicos', ruta: '/buscar' },
      { tipo: 'ir', etiqueta: 'Ver clínicas', ruta: '/buscar?ver=clinicas' },
      volver,
    ],
  },
  mapa: {
    textos: ['En el mapa ves profesionales, clínicas, farmacias, laboratorios y centros de imagen cerca de ti, y puedes abrir la ruta en tu app de mapas.'],
    opciones: [
      { tipo: 'ir', etiqueta: 'Abrir el mapa', ruta: '/mapa' },
      { tipo: 'ir', etiqueta: 'Farmacias', ruta: '/buscar?ver=farmacias' },
      { tipo: 'ir', etiqueta: 'Diagnóstico', ruta: '/buscar?ver=laboratorios' },
      volver,
    ],
  },
  reservar: {
    textos: [
      'Reservar es así: 1) busca al médico, 2) abre su ficha y elige día y hora libre, 3) toca «Reservar cita». La cita queda confirmada al momento.',
      'Puedes buscar sin cuenta; solo te la pedimos al reservar.',
    ],
    opciones: [
      { tipo: 'ir', etiqueta: 'Buscar médicos', ruta: '/buscar' },
      { tipo: 'paso', etiqueta: 'Crear una cuenta', paso: 'cuenta' },
      volver,
    ],
  },
  cancelar: {
    textos: ['Tus citas están en «Mis citas». Desde ahí puedes ver los detalles y cancelar si no puedes asistir. Necesitas iniciar sesión.'],
    opciones: [{ tipo: 'ir', etiqueta: 'Ir a mis citas', ruta: '/citas' }, escribir, volver],
  },
  cuenta: {
    textos: ['Crear la cuenta es gratis: con tu correo o con Google o Facebook. Es la misma cuenta en la web y en la app.'],
    opciones: [
      { tipo: 'ir', etiqueta: 'Crear cuenta', ruta: '/entrar?modo=crear' },
      { tipo: 'ir', etiqueta: 'Iniciar sesión', ruta: '/entrar' },
      volver,
    ],
  },
  profesional: {
    textos: [
      'Tenemos una línea para cada uno: Sanu Pro (profesionales de salud), Sanu Clínica, Sanu Farma y Sanu Lab (laboratorios y centros de imagen). Sanu Traslados y Sanu Técnica llegan más adelante.',
      'Si eres profesional de salud, ya puedes crear tu cuenta de Sanu Pro. Para las demás líneas, déjanos tus datos y te avisamos en cuanto abran.',
    ],
    opciones: [
      { tipo: 'ir', etiqueta: 'Crear mi cuenta de Sanu Pro', ruta: '/registro-profesional' },
      { tipo: 'contacto', etiqueta: 'Dejar mis datos', motivo: 'profesional' },
      volver,
    ],
  },
  urgencia: {
    textos: [
      'Si es una urgencia, acude ahora al servicio de emergencias más cercano o llama a los servicios de emergencia.',
      'No puedo dar consejos médicos, pero sí ayudarte a ver qué hay cerca.',
    ],
    opciones: [{ tipo: 'ir', etiqueta: 'Ver clínicas cerca en el mapa', ruta: '/mapa' }, volver],
  },
  contacto: {
    textos: ['Escríbenos y te respondemos a tu correo. ¿De qué se trata?'],
    opciones: [
      { tipo: 'contacto', etiqueta: 'Una pregunta', motivo: 'general' },
      { tipo: 'contacto', etiqueta: 'Un problema con la web', motivo: 'problema' },
      { tipo: 'contacto', etiqueta: 'Soy profesional', motivo: 'profesional' },
      volver,
    ],
  },
  'no-entendi': {
    textos: ['No estoy seguro de haberte entendido. Elige una opción o escríbelo de otra forma.'],
    opciones: [
      { tipo: 'paso', etiqueta: 'Buscar un médico', paso: 'buscar' },
      { tipo: 'paso', etiqueta: 'Cómo reservar una cita', paso: 'reservar' },
      { tipo: 'paso', etiqueta: 'Hablar con el equipo', paso: 'contacto' },
    ],
  },
};

/** Minúsculas y sin acentos, para comparar lo que escribe la gente. */
export const normalizar = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const reglas: { paso: IdPaso; palabras: RegExp }[] = [
  { paso: 'urgencia', palabras: /\b(urgencia|emergencia|urgente|desmay|sangr|no puedo respirar|dolor (de|en el) pecho)/ },
  { paso: 'cancelar', palabras: /\b(cancel|anul|mis citas|mi cita|reprogram|cambiar (la|mi) cita)/ },
  { paso: 'reservar', palabras: /\b(reserv|agend|pedir (una )?cita|sacar (una )?cita|como (hago|hacer|saco|pido))/ },
  { paso: 'profesional', palabras: /\b(soy (medico|doctor|doctora)|mi consultorio|mi clinica|mi farmacia|mi laboratorio|registrar(me)? como|publicar)/ },
  { paso: 'cuenta', palabras: /\b(cuenta|registr|iniciar sesion|contrasena|clave|entrar)/ },
  { paso: 'contacto', palabras: /\b(contact|hablar con|persona|soporte|queja|reclamo|problema|error|falla|no funciona|correo|whatsapp)/ },
  { paso: 'mapa', palabras: /\b(mapa|cerca|ruta|llegar|direccion|ubicacion|donde queda)/ },
];

export type Interpretacion =
  | { tipo: 'paso'; paso: IdPaso }
  | { tipo: 'ir'; ruta: string; texto: string }
  | { tipo: 'buscar'; termino: string };

/**
 * Lee lo que escribió el usuario. Si nombra una especialidad que existe en el directorio, va directo a
 * los resultados; si coincide con un tema conocido, responde con ese paso; si no, ofrece buscarlo.
 */
export function interpretar(texto: string, especialidades: string[]): Interpretacion {
  const t = normalizar(texto);
  if (!t) return { tipo: 'paso', paso: 'no-entendi' };
  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|menu|inicio|ayuda)\b/.test(t) && t.split(' ').length <= 3) {
    return { tipo: 'paso', paso: 'inicio' };
  }

  const regla = reglas.find((r) => r.palabras.test(t));
  if (regla?.paso === 'urgencia') return { tipo: 'paso', paso: 'urgencia' };

  const especialidad = especialidades.find((e) => {
    const n = normalizar(e);
    // «pediatra» encuentra «Pediatría»: se compara la raíz de cada palabra.
    return t.includes(n) || n.split(' ').some((p) => p.length >= 5 && t.includes(p.slice(0, Math.max(5, p.length - 2))));
  });
  if (especialidad && (!regla || regla.paso === 'mapa')) {
    return { tipo: 'ir', ruta: `/buscar?q=${encodeURIComponent(especialidad)}`, texto: `Te muestro los médicos de ${especialidad}.` };
  }

  if (/\bfarmacia/.test(t)) return { tipo: 'ir', ruta: '/buscar?ver=farmacias', texto: 'Te muestro las farmacias del directorio.' };
  if (/\b(radiograf|rayos|ecograf|tomograf|placa)/.test(t)) {
    return { tipo: 'ir', ruta: '/buscar?ver=laboratorios&tipo=imagen', texto: 'Te muestro los centros de rayos X y ecografía.' };
  }
  if (/\blaboratorio/.test(t) && regla?.paso !== 'profesional') {
    return { tipo: 'ir', ruta: '/buscar?ver=laboratorios', texto: 'Te muestro los laboratorios del directorio.' };
  }
  if (/\bclinica/.test(t) && regla?.paso !== 'profesional') {
    return { tipo: 'ir', ruta: '/buscar?ver=clinicas', texto: 'Te muestro las clínicas del directorio.' };
  }
  if (regla) return { tipo: 'paso', paso: regla.paso };
  if (/\b(medico|doctor|doctora|especialista)\b/.test(t)) return { tipo: 'paso', paso: 'buscar' };

  // Texto corto sin tema conocido: probablemente un nombre o especialidad que no conocemos.
  if (t.split(' ').length <= 4) return { tipo: 'buscar', termino: texto.trim().slice(0, 60) };
  return { tipo: 'paso', paso: 'no-entendi' };
}
