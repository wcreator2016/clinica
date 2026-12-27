import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { pedir, type PerfilCuenta } from '@/api/cliente';
import { useSesion } from '@/sesion/sesion';
import { nombreDeCiudad } from './ciudades';
import { guardarPreferencia, leerPreferencia } from './preferencias';

let actual: string | null | undefined;
const oyentes = new Set<() => void>();
const leer = () => {
  if (actual === undefined) {
    const guardada = leerPreferencia('ciudad');
    actual = guardada ? nombreDeCiudad(guardada) : guardada;
  }
  return actual;
};
const escuchar = (f: () => void) => {
  oyentes.add(f);
  return () => {
    oyentes.delete(f);
  };
};
function poner(escrita: string) {
  const ciudad = nombreDeCiudad(escrita);
  if (ciudad === leer()) return;
  actual = ciudad;
  guardarPreferencia('ciudad', ciudad);
  oyentes.forEach((f) => f());
}

/** La ciudad de la persona en toda la app, con o sin cuenta. Con cuenta, manda la del perfil. */
export function useCiudad() {
  const { token } = useSesion();
  const ciudad = useSyncExternalStore(escuchar, leer);

  useEffect(() => {
    if (!token) return;
    let vigente = true;
    pedir<PerfilCuenta>('/perfil', { token }).then(
      (p) => {
        if (vigente && p.ciudad) poner(p.ciudad);
      },
      () => undefined,
    );
    return () => {
      vigente = false;
    };
  }, [token]);

  /** Se guarda en el teléfono y, con cuenta, también en el perfil. */
  const elegir = useCallback(
    async (nueva: string) => {
      if (token) await pedir('/perfil', { metodo: 'PATCH', token, cuerpo: { ciudad: nombreDeCiudad(nueva) } });
      poner(nueva);
    },
    [token],
  );
  return { ciudad, elegir };
}
