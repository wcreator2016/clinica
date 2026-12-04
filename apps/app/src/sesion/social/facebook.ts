import { useAuthRequest } from 'expo-auth-session/providers/facebook';
import { type AccesoProveedor, configSocial } from './config';

/** Facebook en web y móvil: devuelve un token de acceso que la API verifica con Facebook. */
export function useFacebook(): AccesoProveedor {
  const [peticion, , abrir] = useAuthRequest({
    clientId: configSocial.facebook || 'sin-configurar',
    scopes: ['public_profile', 'email'],
  });
  return {
    disponible: configSocial.facebook !== '' && peticion !== null,
    iniciar: async () => {
      const r = await abrir();
      if (r.type === 'success') return r.authentication?.accessToken ?? r.params.access_token ?? null;
      if (r.type === 'error') throw new Error(r.error?.message ?? 'facebook');
      return null;
    },
  };
}
