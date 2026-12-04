import { useCallback, useRef, useState } from 'react';
import { ErrorApi, nuevaClave, pedir } from './cliente';

/**
 * Acciones que cambian una cita (aceptar, declinar, proponer, responder un cambio) con reintento seguro:
 * una clave por acción y cita, no por pulsación. Si la respuesta se pierde (sin conexión o fallo del
 * servidor), el reintento usa la misma clave y recupera el resultado original. Un rechazo (4xx) es
 * definitivo y la clave se descarta.
 */
export function useAccionCita(token: string, alTerminar: () => Promise<void> | void) {
  const claves = useRef(new Map<string, string>());
  const [enCurso, setEnCurso] = useState<string | null>(null);
  const [error, setError] = useState<{ citaId: string; mensaje: string } | null>(null);

  const ejecutar = useCallback(
    async (citaId: string, accion: string, cuerpo: unknown = {}): Promise<boolean> => {
      const id = `${accion}:${citaId}`;
      let clave = claves.current.get(id);
      if (!clave) {
        clave = nuevaClave();
        claves.current.set(id, clave);
      }
      setEnCurso(id);
      setError(null);
      try {
        await pedir(`/citas/${citaId}/${accion}`, { metodo: 'POST', token, clave, cuerpo });
        claves.current.delete(id);
        await alTerminar();
        return true;
      } catch (e) {
        const incierto = !(e instanceof ErrorApi) || e.estado === 0 || e.estado >= 500;
        if (!incierto) claves.current.delete(id);
        setError({ citaId, mensaje: e instanceof ErrorApi ? e.message : 'No pudimos completar la acción.' });
        // El plazo terminó o la cita cambió: la lista ya no es la de antes.
        if (e instanceof ErrorApi && (e.codigo === 'plazo_terminado' || e.codigo === 'estado_no_permite')) {
          await alTerminar();
        }
        return false;
      } finally {
        setEnCurso(null);
      }
    },
    [token, alTerminar],
  );

  return {
    ejecutar,
    /** ¿Está en curso esta acción sobre esta cita? */
    cargando: (citaId: string, accion: string) => enCurso === `${accion}:${citaId}`,
    error,
    limpiarError: () => setError(null),
  };
}
