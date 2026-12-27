import { useCallback, useEffect, useState } from 'react';
import { ErrorApi, pedir } from '@/api/cliente';
import { useSesion } from '@/sesion/sesion';

/**
 * Carga datos públicos de la API. Con `ruta` nula no pide nada.
 * Si cambia la ruta mientras llega una respuesta anterior, esa se descarta.
 * `cargando` se deriva de si ya hay respuesta para la petición vigente.
 */
export function useDatos<T>(ruta: string | null, mensajeError = 'No pudimos cargar la información.') {
  const [intento, setIntento] = useState(0);
  const [resultado, setResultado] = useState<{ clave: string; datos: T | null; error: string | null }>({
    clave: '',
    datos: null,
    error: null,
  });
  // Al entrar o salir con una cuenta de prueba cambia lo que enseña el directorio: se vuelve a pedir.
  const esPrueba = Boolean(useSesion().usuario?.esPrueba);
  const clave = ruta === null ? null : `${intento}|${esPrueba ? 'prueba' : ''}|${ruta}`;

  useEffect(() => {
    if (ruta === null || clave === null) return;
    let vigente = true;
    pedir<T>(ruta).then(
      (datos) => {
        if (vigente) setResultado({ clave, datos, error: null });
      },
      (e: unknown) => {
        if (vigente) {
          const error = e instanceof ErrorApi ? e.message : mensajeError;
          setResultado((previo) => ({ clave, datos: previo.datos, error }));
        }
      },
    );
    return () => {
      vigente = false;
    };
  }, [ruta, clave, mensajeError]);

  const recargar = useCallback(() => setIntento((n) => n + 1), []);
  const respondida = clave !== null && resultado.clave === clave;

  return {
    datos: resultado.datos,
    error: respondida ? resultado.error : null,
    cargando: clave !== null && !respondida,
    recargar,
  };
}

/** Arma una ruta con parámetros, omitiendo los vacíos. */
export function conParametros(ruta: string, parametros: Record<string, string | null | undefined>): string {
  const pares = Object.entries(parametros).filter(([, v]) => v !== null && v !== undefined && v !== '');
  if (pares.length === 0) return ruta;
  return `${ruta}?${pares.map(([k, v]) => `${k}=${encodeURIComponent(v as string)}`).join('&')}`;
}
