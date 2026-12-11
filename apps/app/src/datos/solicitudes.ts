import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useAccionCita } from '@/api/acciones';
import { type CitaMedico, ErrorApi, type HoraLibre, pedir } from '@/api/cliente';
import { claveDia } from '@/util/fechas';

/**
 * Solicitudes del médico (8.3), compartidas por la app y la web: las horas flexibles que esperan su
 * respuesta, los cambios que esperan al paciente y las próximas citas confirmadas.
 */
export function useSolicitudes(token: string) {
  const [citas, setCitas] = useState<CitaMedico[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setCitas(await pedir<CitaMedico[]>('/medico/citas', { token }));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tus citas.');
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const accion = useAccionCita(token, cargar);
  const lista = citas ?? [];
  return {
    citas,
    error,
    cargar,
    accion,
    pendientes: lista.filter((c) => c.estado === 'pendiente'),
    enEspera: lista.filter((c) => c.estado === 'cambio_propuesto'),
    proximas: lista.filter((c) => c.estado === 'confirmada'),
  };
}

/** Lo que el médico puede hacer con una cita según su estado y la hora (4.1). */
export function permisosCita(c: CitaMedico, ahora: number) {
  const yaEmpezo = new Date(c.inicio).getTime() <= ahora;
  return {
    yaEmpezo,
    puedeProponer: c.estado === 'pendiente' || (c.estado === 'confirmada' && c.tipo === 'flexible' && !yaEmpezo),
    puedeCancelar: (c.estado === 'confirmada' && !yaEmpezo) || c.estado === 'cambio_propuesto',
    /** Llegó la hora de una cita confirmada: toca decir cómo fue. */
    pideResultado: c.estado === 'confirmada' && yaEmpezo,
  };
}

/** Horas libres propias de los próximos 14 días, agrupadas por día, para proponer un cambio. */
export function useHorasLibres(token: string) {
  const [horas, setHoras] = useState<HoraLibre[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setHoras(await pedir<HoraLibre[]>('/medico/horas-libres?dias=14', { token }));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tus horas libres.');
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const dias = useMemo(() => {
    const mapa = new Map<string, HoraLibre[]>();
    for (const h of horas ?? []) {
      const k = claveDia(h.inicio);
      mapa.set(k, [...(mapa.get(k) ?? []), h]);
    }
    return [...mapa.entries()];
  }, [horas]);
  const variosConsultorios = new Set((horas ?? []).map((h) => h.medicoConsultorioId)).size > 1;

  return { horas, error, dias, variosConsultorios };
}
