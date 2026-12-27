import { useEffect, useState } from 'react';
import type { AreaSalud, ClinicaListada, Especialidad, Establecimiento, MedicoListado, Profesion } from '@/api/cliente';
import { claveDia } from '@/util/fechas';
import { conParametros, useDatos } from './usar-datos';

export type Vista = 'medicos' | 'clinicas' | 'farmacias' | 'laboratorios';

export const vistas: { id: Vista; titulo: string }[] = [
  { id: 'medicos', titulo: 'Profesionales' },
  { id: 'clinicas', titulo: 'Clínicas' },
  { id: 'farmacias', titulo: 'Farmacias' },
  // La pestaña conserva su id (enlaces ?ver=laboratorios), pero reúne laboratorios y centros de imagen.
  { id: 'laboratorios', titulo: 'Diagnóstico' },
];

/** Cuántos profesionales tienen una hora libre hoy. */
export function conHoraHoy(medicos: MedicoListado[] | null | undefined): number {
  const hoy = claveDia(new Date().toISOString());
  return new Set(medicos?.filter((m) => m.proximaHora && claveDia(m.proximaHora.inicio) === hoy).map((m) => m.medicoId)).size;
}

export const esVista = (v: unknown): v is Vista => vistas.some((x) => x.id === v);

/** Retrasa un valor (búsqueda al escribir) para no pedir en cada tecla. */
export function useRetrasado<T>(valor: T, ms = 350): T {
  const [retrasado, setRetrasado] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setRetrasado(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return retrasado;
}

/** Los datos del directorio según la pestaña y los filtros. */
export function useDirectorio(
  vista: Vista,
  filtros: {
    q: string;
    profesion?: string | null;
    /** Área de salud: todas sus profesiones a la vez (desde «¿Qué necesitas?» de la portada). */
    area?: AreaSalud | null;
    especialidad: string | null;
    ciudad: string | null;
    aDomicilio?: boolean;
    /** En «Diagnóstico»: solo laboratorios o solo centros de imagen; sin él, los dos. */
    diagnostico?: 'laboratorio' | 'imagen' | null;
  },
) {
  const q = useRetrasado(filtros.q.trim());
  const profesion = filtros.profesion ?? null;
  const medicos = useDatos<MedicoListado[]>(
    vista === 'medicos'
      ? conParametros('/medicos', {
          q,
          profesion,
          area: filtros.area ?? null,
          especialidad: filtros.especialidad,
          ciudad: filtros.ciudad,
          modalidad: filtros.aDomicilio ? 'domicilio' : null,
        })
      : null,
    'No pudimos cargar los profesionales.',
  );
  const clinicas = useDatos<ClinicaListada[]>(
    vista === 'clinicas' ? conParametros('/clinicas', { q, ciudad: filtros.ciudad }) : null,
    'No pudimos cargar las clínicas.',
  );
  const tipo = vista === 'farmacias' ? 'farmacia' : vista === 'laboratorios' ? (filtros.diagnostico ?? 'diagnostico') : null;
  const lugares = useDatos<Establecimiento[]>(
    tipo ? conParametros('/establecimientos', { tipo, q, ciudad: filtros.ciudad }) : null,
    'No pudimos cargar el directorio.',
  );
  const profesiones = useDatos<Profesion[]>('/profesiones').datos ?? [];
  const especialidades = useDatos<Especialidad[]>(conParametros('/especialidades', { profesion })).datos ?? [];
  const ciudades = useDatos<string[]>('/ciudades').datos ?? [];
  const activa = vista === 'medicos' ? medicos : vista === 'clinicas' ? clinicas : lugares;
  return {
    medicos: medicos.datos,
    clinicas: clinicas.datos,
    lugares: lugares.datos,
    profesiones,
    especialidades,
    ciudades,
    error: activa.error,
    cargando: activa.cargando && activa.datos === null,
    recargar: activa.recargar,
    busquedaAplicada: q,
  };
}

/**
 * Texto bajo el título con cifras reales, nunca redondeadas hacia arriba. Con una profesión elegida
 * se cuenta por su nombre («12 fisioterapeutas»); sin ella, «profesionales».
 */
/** Áreas que se pueden pedir en el buscador (?area=), con su nombre para el filtro. */
export const AREAS_BUSCADOR: Partial<Record<AreaSalud, string>> = {
  consulta: 'Consultas',
  terapias: 'Terapias',
  enfermeria: 'Enfermería',
  diagnostico: 'Diagnóstico',
};
export const esAreaBuscador = (v: unknown): v is AreaSalud => typeof v === 'string' && v in AREAS_BUSCADOR;

export function resumenDirectorio(
  vista: Vista,
  n: number | null,
  especialidades: number,
  profesion?: Profesion | null,
  diagnostico?: 'laboratorio' | 'imagen' | null,
) {
  if (n === null) return '';
  const plural = (k: number, uno: string, varios: string) => `${k} ${k === 1 ? uno : varios}`;
  switch (vista) {
    case 'medicos': {
      const cuantos = profesion ? `${n} ${profesion.plural.toLowerCase()}` : plural(n, 'profesional', 'profesionales');
      const servicios =
        profesion && profesion.slug !== 'medicina'
          ? plural(especialidades, 'servicio', 'servicios')
          : plural(especialidades, 'especialidad', 'especialidades');
      return especialidades > 0 ? `${cuantos} en ${servicios}` : cuantos;
    }
    case 'clinicas':
      return plural(n, 'clínica', 'clínicas');
    case 'farmacias':
      return plural(n, 'farmacia', 'farmacias');
    case 'laboratorios':
      return diagnostico === 'laboratorio'
        ? plural(n, 'laboratorio', 'laboratorios')
        : diagnostico === 'imagen'
          ? plural(n, 'centro de imagen', 'centros de imagen')
          : plural(n, 'lugar de diagnóstico', 'lugares de diagnóstico');
  }
}
