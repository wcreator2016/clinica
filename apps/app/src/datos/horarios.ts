import { useFocusEffect } from 'expo-router';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { ErrorApi, pedir } from '@/api/cliente';
import { claveDia } from '@/util/fechas';

export type TipoHora = 'automatica' | 'flexible';

export interface BloqueHorario {
  id: string;
  /** 0 = domingo … 6 = sábado. */
  diaSemana: number;
  inicio: string;
  fin: string;
  duracionMinutos: number;
  tipo: TipoHora;
}

export interface ConsultorioHorario {
  medicoConsultorioId: string;
  nombre: string;
  direccion: string;
  activo: boolean;
  bloques: BloqueHorario[];
}

export type DatosBloque = Omit<BloqueHorario, 'id'> & { medicoConsultorioId: string };

const mensaje = (e: unknown, porDefecto: string) => (e instanceof ErrorApi ? e.message : porDefecto);

/** Minutos de consulta de un bloque («08:00»–«12:00» → 240). */
export function minutosBloque(b: Pick<BloqueHorario, 'inicio' | 'fin'>): number {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return m(b.fin) - m(b.inicio);
}

/** Horario semanal del médico, con las acciones para cambiarlo. */
export function useHorarios(token: string) {
  const [consultorios, setConsultorios] = useState<ConsultorioHorario[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setConsultorios(await pedir<ConsultorioHorario[]>('/medico/horarios', { token }));
      setError(null);
    } catch (e) {
      setError(mensaje(e, 'No pudimos cargar tus horarios.'));
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  /** Crea (sin id) o cambia un bloque. Devuelve el mensaje de error, o null si salió bien. */
  const guardarBloque = useCallback(
    async (id: string | null, datos: DatosBloque): Promise<string | null> => {
      try {
        await pedir(id ? `/medico/horarios/${id}` : '/medico/horarios', { metodo: id ? 'PUT' : 'POST', token, cuerpo: datos });
        await cargar();
        return null;
      } catch (e) {
        return mensaje(e, 'No pudimos guardar el horario.');
      }
    },
    [token, cargar],
  );

  const borrarBloque = useCallback(
    async (id: string): Promise<string | null> => {
      try {
        await pedir(`/medico/horarios/${id}`, { metodo: 'DELETE', token });
        await cargar();
        return null;
      } catch (e) {
        return mensaje(e, 'No pudimos quitar el horario.');
      }
    },
    [token, cargar],
  );

  return { consultorios, error, cargar, guardarBloque, borrarBloque };
}

// ---------------------------------------------------------------------------
// Calendario: plantilla semanal + días ajustados a mano
// ---------------------------------------------------------------------------

/** La semana empieza el lunes. 0 = domingo, como en la API. */
export const SEMANA = [1, 2, 3, 4, 5, 6, 0];
export const NOMBRE_DIA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const CORTO_DIA = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const DURACIONES = [15, 20, 30, 45, 60, 90];

const ZONA = 'America/Caracas';
const fmtHora = new Intl.DateTimeFormat('es-VE', { timeZone: ZONA, hour: 'numeric', minute: '2-digit' });
const fmtHHMM = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** «8:00 a. m.» a partir de «08:00». */
export const horaLegible = (hhmm: string) => fmtHora.format(new Date(`2026-01-05T${hhmm}:00-04:00`));
/** «14:30» en hora de Caracas a partir de un instante ISO. */
export const hhmmCaracas = (iso: string) => fmtHHMM.format(new Date(iso));
/** AAAA-MM-DD de hoy en Caracas. */
export const hoyCaracas = () => claveDia(new Date().toISOString());
/** Día de la semana (0 = domingo) de una fecha AAAA-MM-DD. */
export const diaSemanaDe = (fecha: string) => new Date(`${fecha}T12:00:00Z`).getUTCDay();
export const sumarDias = (fecha: string, n: number) => new Date(Date.parse(`${fecha}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Un bloque de consulta de un día, sin su día. */
export interface Tramo {
  medicoConsultorioId: string;
  inicio: string;
  fin: string;
  duracionMinutos: number;
  tipo: TipoHora;
}

export interface CitaDelDia {
  id: string;
  inicio: string;
  fin: string;
  estado: string;
  pacienteNombre: string;
  medicoConsultorioId: string;
}

/** Bloques de la plantilla para un día de la semana, en los consultorios activos. */
export function bloquesPlantilla(consultorios: ConsultorioHorario[], diaSemana: number): Tramo[] {
  return consultorios
    .filter((c) => c.activo)
    .flatMap((c) =>
      c.bloques
        .filter((b) => b.diaSemana === diaSemana)
        .map((b) => ({ medicoConsultorioId: c.medicoConsultorioId, inicio: b.inicio, fin: b.fin, duracionMinutos: b.duracionMinutos, tipo: b.tipo })),
    )
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
}

/** ¿La cita cae dentro de alguno de los bloques (del mismo consultorio)? */
export function citaCubierta(cita: CitaDelDia, bloques: Tramo[]): boolean {
  const inicio = hhmmCaracas(cita.inicio);
  const fin = hhmmCaracas(cita.fin) === '00:00' ? '24:00' : hhmmCaracas(cita.fin);
  return bloques.some((b) => b.medicoConsultorioId === cita.medicoConsultorioId && b.inicio <= inicio && fin <= b.fin);
}

interface DatosCalendario {
  desde: string;
  ajustes: Map<string, Tramo[]>;
  citas: CitaDelDia[];
}

/** Días ajustados y citas entre dos fechas, con las acciones para cambiar el calendario. */
export function useCalendario(token: string, desde: string, hasta: string) {
  const [datos, setDatos] = useState<DatosCalendario | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ultima = useRef('');
  const rango = `${desde}/${hasta}`;
  useLayoutEffect(() => {
    ultima.current = rango;
  }, [rango]);

  const cargar = useCallback(async () => {
    try {
      const r = await pedir<{ ajustes: { fecha: string; bloques: Tramo[] }[]; citas: CitaDelDia[] }>(
        `/medico/calendario?desde=${desde}&hasta=${hasta}`,
        { token },
      );
      // Si el médico ya cambió de mes, esta respuesta llega tarde: se descarta.
      if (ultima.current && ultima.current !== `${desde}/${hasta}`) return;
      setDatos({ desde, ajustes: new Map(r.ajustes.map((a) => [a.fecha, a.bloques])), citas: r.citas });
      setError(null);
    } catch (e) {
      setError(mensaje(e, 'No pudimos cargar tu calendario.'));
    }
  }, [token, desde, hasta]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const accion = useCallback(
    async (ruta: string, metodo: 'PUT' | 'DELETE', cuerpo?: unknown): Promise<string | null> => {
      try {
        await pedir(ruta, { metodo, token, cuerpo });
        await cargar();
        return null;
      } catch (e) {
        return mensaje(e, 'No pudimos guardar el cambio.');
      }
    },
    [token, cargar],
  );

  return {
    /** Solo si corresponde al rango pedido (al cambiar de mes queda null hasta que llegue). */
    datos: datos && datos.desde === desde ? datos : null,
    error,
    cargar,
    /** Fija las horas de una fecha; sin bloques, ese día no atiende. */
    ajustarDia: (fecha: string, bloques: Tramo[]) => accion(`/medico/calendario/${fecha}`, 'PUT', { bloques }),
    /** El día vuelve a seguir la plantilla. */
    restaurarDia: (fecha: string) => accion(`/medico/calendario/${fecha}`, 'DELETE'),
    /** Cambia la plantilla de un día de la semana (todos los martes, p. ej.). */
    cambiarPlantilla: (diaSemana: number, bloques: Tramo[]) => accion(`/medico/plantilla/${diaSemana}`, 'PUT', { bloques }),
  };
}
