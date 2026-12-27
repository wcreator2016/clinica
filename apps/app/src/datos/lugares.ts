import type { Establecimiento } from '@/api/cliente';

/** Respuesta de GET /mapa: consultorios con profesionales visibles, farmacias, laboratorios y centros de imagen. */
export interface PuntosMapa {
  consultorios: {
    id: string;
    nombre: string;
    direccion: string;
    ciudad: string | null;
    lat: number;
    lng: number;
    clinicaSlug: string | null;
    clinicaNombre: string | null;
    clinicaFotoUrl?: string | null;
    medicos: { medicoId: string; nombre: string; profesion: string; especialidades: string[] }[];
  }[];
  establecimientos: Establecimiento[];
}

export type TipoLugar = 'consultorio' | 'clinica' | 'farmacia' | 'laboratorio' | 'imagen';

export interface Lugar {
  clave: string;
  tipo: TipoLugar;
  /** El nombre de la clínica o del establecimiento; para un consultorio propio, su nombre. */
  titulo: string;
  /** La sede, cuando la clínica tiene varias. */
  sede: string | null;
  direccion: string;
  ciudad: string | null;
  medicos: { medicoId: string; nombre: string; profesion: string; especialidades: string[] }[];
  fotoUrl: string | null;
  /** Como lo escribió su dueño; los consultorios no tienen. */
  horario?: string | null;
  /** Ficha a la que lleva «Ver ficha», si la hay. */
  enlace: string | null;
  lat: number;
  lng: number;
}

/**
 * La sede sin repetir la clínica: «Vista Serena · Sede 1» dentro de «Vista Serena» es «Sede 1»;
 * si el consultorio se llama igual que la clínica, no hay sede que mostrar.
 */
export function sedeDe(nombre: string, clinica: string): string | null {
  if (nombre === clinica) return null;
  const prefijo = `${clinica} · `;
  return nombre.startsWith(prefijo) ? nombre.slice(prefijo.length) : nombre;
}

export function lugaresDeMapa(datos: PuntosMapa): Lugar[] {
  return [
    ...datos.consultorios.map((c): Lugar => {
      const enClinica = !!c.clinicaNombre;
      return {
        clave: c.id,
        tipo: enClinica ? 'clinica' : 'consultorio',
        titulo: c.clinicaNombre ?? c.nombre,
        sede: c.clinicaNombre ? sedeDe(c.nombre, c.clinicaNombre) : null,
        direccion: c.direccion,
        ciudad: c.ciudad,
        medicos: c.medicos,
        fotoUrl: c.clinicaFotoUrl ?? null,
        enlace: c.clinicaSlug ? `/clinica/${c.clinicaSlug}` : c.medicos.length === 1 ? `/medico/${c.medicos[0].medicoId}` : null,
        lat: c.lat,
        lng: c.lng,
      };
    }),
    ...datos.establecimientos.map((e): Lugar => ({
      clave: e.slug,
      tipo: e.tipo,
      titulo: e.nombre,
      sede: null,
      direccion: e.direccion,
      ciudad: e.ciudad,
      medicos: [],
      fotoUrl: e.fotoUrl,
      horario: e.horario,
      enlace: `/lugar/${e.slug}`,
      lat: e.lat,
      lng: e.lng,
    })),
  ];
}

/** Cuántos lugares hay de cada tipo en una ciudad (o en todas). Una clínica con varias sedes cuenta una vez. */
export function contarLugares(datos: PuntosMapa, ciudad: string | null) {
  const aqui = lugaresDeMapa(datos).filter((l) => !ciudad || l.ciudad === ciudad);
  const de = (...tipos: TipoLugar[]) => aqui.filter((l) => tipos.includes(l.tipo));
  return {
    todos: aqui.length,
    farmacias: de('farmacia').length,
    clinicas: new Set(de('clinica').map((l) => l.titulo)).size,
    examenes: de('laboratorio', 'imagen').length,
  };
}
