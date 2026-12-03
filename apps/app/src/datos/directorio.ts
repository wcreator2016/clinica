import { useEffect, useState } from 'react';
import type { ClinicaListada, Especialidad, Establecimiento, MedicoListado } from '@/api/cliente';
import { conParametros, useDatos } from './usar-datos';

export type Vista = 'medicos' | 'clinicas' | 'farmacias' | 'laboratorios';

export const vistas: { id: Vista; titulo: string }[] = [
  { id: 'medicos', titulo: 'Médicos' },
  { id: 'clinicas', titulo: 'Clínicas' },
  { id: 'farmacias', titulo: 'Farmacias' },
  { id: 'laboratorios', titulo: 'Laboratorios' },
];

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
export function useDirectorio(vista: Vista, filtros: { q: string; especialidad: string | null; ciudad: string | null }) {
  const q = useRetrasado(filtros.q.trim());
  const medicos = useDatos<MedicoListado[]>(
    vista === 'medicos' ? conParametros('/medicos', { q, especialidad: filtros.especialidad, ciudad: filtros.ciudad }) : null,
    'No pudimos cargar los médicos.',
  );
  const clinicas = useDatos<ClinicaListada[]>(
    vista === 'clinicas' ? conParametros('/clinicas', { q, ciudad: filtros.ciudad }) : null,
    'No pudimos cargar las clínicas.',
  );
  const tipo = vista === 'farmacias' ? 'farmacia' : vista === 'laboratorios' ? 'laboratorio' : null;
  const lugares = useDatos<Establecimiento[]>(
    tipo ? conParametros('/establecimientos', { tipo, q, ciudad: filtros.ciudad }) : null,
    'No pudimos cargar el directorio.',
  );
  const especialidades = useDatos<Especialidad[]>('/especialidades').datos ?? [];
  const ciudades = useDatos<string[]>('/ciudades').datos ?? [];
  const activa = vista === 'medicos' ? medicos : vista === 'clinicas' ? clinicas : lugares;
  return {
    medicos: medicos.datos,
    clinicas: clinicas.datos,
    lugares: lugares.datos,
    especialidades,
    ciudades,
    error: activa.error,
    cargando: activa.cargando && activa.datos === null,
    recargar: activa.recargar,
    busquedaAplicada: q,
  };
}

/** Texto bajo el título con cifras reales, nunca redondeadas hacia arriba. */
export function resumenDirectorio(vista: Vista, n: number | null, especialidades: number) {
  if (n === null) return '';
  const plural = (k: number, uno: string, varios: string) => `${k} ${k === 1 ? uno : varios}`;
  switch (vista) {
    case 'medicos':
      return especialidades > 0
        ? `${plural(n, 'médico', 'médicos')} en ${plural(especialidades, 'especialidad', 'especialidades')}`
        : plural(n, 'médico', 'médicos');
    case 'clinicas':
      return plural(n, 'clínica', 'clínicas');
    case 'farmacias':
      return plural(n, 'farmacia', 'farmacias');
    case 'laboratorios':
      return plural(n, 'laboratorio', 'laboratorios');
  }
}
