import { useEffect } from 'react';
import { pedir, type PerfilCuenta } from '@/api/cliente';

/** Con cuenta, avisa una vez de la ciudad guardada en el perfil. Sin ciudad o sin red, no hace nada. */
export function useCiudadPerfil(token: string | null | undefined, alSaberla: (ciudad: string) => void) {
  useEffect(() => {
    if (!token) return;
    let vigente = true;
    pedir<PerfilCuenta>('/perfil', { token }).then(
      (p) => {
        if (vigente && p.ciudad) alSaberla(p.ciudad);
      },
      () => undefined,
    );
    return () => {
      vigente = false;
    };
    // Solo al entrar: si la persona cambia de ciudad, no se la vuelve a mover.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
}
