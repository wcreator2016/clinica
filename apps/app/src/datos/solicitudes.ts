import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { type CitaMedico, ErrorApi, type HoraLibre, pedir } from '@/api/cliente';
import { claveDia } from '@/util/fechas';

/**
 * Lo que espera una respuesta, compartido por la Agenda de la app y la de la web: los cambios de hora
 * que esperan al paciente y, mientras queden, las solicitudes de antes que esperan al médico
 * (de cuando había horas flexibles). No depende de las fechas que se estén mirando.
 */
export function useCitasEnEspera(token: string) {
  const [citas, setCitas] = useState<CitaMedico[] | null>(null);

  const cargar = useCallback(async () => {
    try {
      setCitas(await pedir<CitaMedico[]>('/medico/citas', { token }));
    } catch (e) {
      // Sin esta lista la Agenda sigue funcionando: solo falta el apartado «En espera».
      if (!(e instanceof ErrorApi)) throw e;
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const lista = citas ?? [];
  const pendientes = lista.filter((c) => c.estado === 'pendiente');
  const enEspera = lista.filter((c) => c.estado === 'cambio_propuesto');
  return { cargado: citas !== null, cargar, pendientes, enEspera, total: pendientes.length + enEspera.length };
}

/** Lo que el médico puede hacer con una cita según su estado y la hora (4.1). */
export function permisosCita(c: CitaMedico, ahora: number) {
  const yaEmpezo = new Date(c.inicio).getTime() <= ahora;
  return {
    yaEmpezo,
    // Proponer otra hora deja al paciente tiempo para responder: hace falta que falten al menos 2 horas.
    puedeProponer: c.estado === 'pendiente' || (c.estado === 'confirmada' && new Date(c.inicio).getTime() - ahora >= 2 * 3_600_000),
    puedeCancelar: (c.estado === 'confirmada' && !yaEmpezo) || c.estado === 'cambio_propuesto',
    /** Llegó la hora de una cita confirmada: toca decir cómo fue. */
    pideResultado: c.estado === 'confirmada' && yaEmpezo,
  };
}

/** Horas libres propias de los próximos 14 días, agrupadas por día, para proponer un cambio. */
export function useHorasLibres(token: string, modalidad?: HoraLibre['modalidad']) {
  const [todas, setHoras] = useState<HoraLibre[] | null>(null);
  // Una cita a domicilio solo se mueve a otra hora a domicilio, y una de consultorio a un consultorio.
  const horas = useMemo(
    () => (todas && modalidad ? todas.filter((h) => (h.modalidad ?? 'consultorio') === modalidad) : todas),
    [todas, modalidad],
  );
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
