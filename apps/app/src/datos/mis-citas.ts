import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useAccionCita } from '@/api/acciones';
import { ErrorApi, type MiCita, nuevaClave, pedir } from '@/api/cliente';

/** Estados de una cita que todavía cuenta para el cupo y se puede tocar. */
export const ESTADOS_ACTIVOS = ['pendiente', 'confirmada', 'cambio_propuesto'];
export const MAXIMO_ACTIVAS = 3;
const DOS_HORAS = 2 * 60 * 60 * 1000;

/**
 * Las citas del paciente y lo que puede hacer con ellas (cancelar, responder a un cambio de hora).
 * Lo comparten la pantalla de la app y la de la web; cada una pone su propio diseño.
 */
export function useMisCitas(token: string) {
  const [citas, setCitas] = useState<MiCita[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState<string | null>(null);
  const [errorCancelar, setErrorCancelar] = useState<{ id: string; mensaje: string } | null>(null);
  // Hora de referencia para «se puede cancelar»: se fija al cargar, no en cada render.
  const [ahora, setAhora] = useState(() => Date.now());
  // Una clave por cancelación, no por pulsación: si la respuesta se pierde, el reintento recupera el resultado
  // original en vez de intentarlo de nuevo. Solo se descarta cuando el resultado ya se conoce.
  const clavesCancelar = useRef(new Map<string, string>());

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setCitas(await pedir<MiCita[]>('/citas/mias', { token }));
      setAhora(Date.now());
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tus citas.');
    }
  }, [token]);

  const cambio = useAccionCita(token, cargar);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  /** Devuelve si se canceló. */
  const cancelar = async (id: string): Promise<boolean> => {
    setCancelando(id);
    setErrorCancelar(null);
    let clave = clavesCancelar.current.get(id);
    if (!clave) {
      clave = nuevaClave();
      clavesCancelar.current.set(id, clave);
    }
    try {
      await pedir(`/citas/${id}/cancelar`, { metodo: 'POST', token, clave, cuerpo: {} });
      clavesCancelar.current.delete(id);
      await cargar();
      return true;
    } catch (e) {
      // Sin conexión o fallo del servidor: no sabemos si se canceló, así que se guarda la clave para el reintento.
      // Un rechazo (4xx) es definitivo: el servidor no canceló y la clave ya no sirve.
      const incierto = !(e instanceof ErrorApi) || e.estado === 0 || e.estado >= 500;
      if (!incierto) clavesCancelar.current.delete(id);
      setErrorCancelar({ id, mensaje: e instanceof ErrorApi ? e.message : 'No pudimos cancelar la cita.' });
      return false;
    } finally {
      setCancelando(null);
    }
  };

  /** Se puede cancelar desde la app hasta 2 horas antes. */
  const puedeCancelar = (c: MiCita) => new Date(c.inicioPropuesto ?? c.inicio).getTime() - ahora >= DOS_HORAS;

  const proximas = (citas ?? []).filter((c) => ESTADOS_ACTIVOS.includes(c.estado));
  const anteriores = (citas ?? []).filter((c) => !ESTADOS_ACTIVOS.includes(c.estado));

  return { citas, ahora, error, cargar, proximas, anteriores, cancelar, cancelando, errorCancelar, puedeCancelar, cambio };
}

/** Termina una frase con punto sin duplicarlo («… 2:15 p. m.» no lleva otro). */
export const conPunto = (texto: string) => (/[.!?…]$/.test(texto) ? texto : `${texto}.`);
