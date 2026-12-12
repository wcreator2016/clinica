import type { CuentaProfesional } from '@/api/cliente';

/** Días de prueba gratis al aprobar a un profesional (la API los da: `DIAS_PRUEBA`). */
export const DIAS_PRUEBA = 30;

/** «2026-12-31» → «31 de diciembre». */
export function fechaCorta(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('es-VE', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(a, m - 1, d)));
}

export interface PasoCuenta {
  clave: 'documento' | 'consultorios' | 'horarios';
  texto: string;
  hecho: boolean;
}

/** Lo que le falta a un profesional para que, al aprobarlo, su ficha se pueda reservar. */
export function pasosCuenta(c: CuentaProfesional): PasoCuenta[] {
  return [
    { clave: 'documento', texto: 'Foto de tu carnet o título', hecho: c.documento },
    { clave: 'consultorios', texto: 'Dónde atiendes (consultorio o domicilio)', hecho: c.consultorios > 0 },
    { clave: 'horarios', texto: 'Tus horarios', hecho: c.bloquesHorario > 0 },
  ];
}
