/**
 * Cómo aparece el título en la ficha, en masculino y en femenino, para cada profesión que se puede
 * registrar. Quien se registra elige uno de los dos; una profesión fuera de esta lista no se ofrece.
 */
export const TITULOS: Record<string, readonly [string, string]> = {
  medicina: ['Médico', 'Médica'],
  odontologia: ['Odontólogo', 'Odontóloga'],
  psicologia: ['Psicólogo', 'Psicóloga'],
  fisioterapia: ['Fisioterapeuta', 'Fisioterapeuta'],
  'terapia-ocupacional': ['Terapeuta ocupacional', 'Terapeuta ocupacional'],
  enfermeria: ['Enfermero', 'Enfermera'],
  radiologia: ['Técnico radiólogo', 'Técnica radióloga'],
};

/** Los títulos distintos de una profesión (uno solo si no cambia con el género). */
export const titulosDe = (slug: string): string[] => [...new Set(TITULOS[slug] ?? [])];
