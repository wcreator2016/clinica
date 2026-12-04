import { makeRedirectUri, ResponseType, useAuthRequest, useAutoDiscovery } from 'expo-auth-session';
import { randomUUID } from 'expo-crypto';
import { useState } from 'react';
import { type AccesoProveedor, configSocial } from './config';

/** Google en la web: ventana emergente de Google que devuelve un `id_token` (OpenID Connect). */
export function useGoogle(): AccesoProveedor {
  const descubrimiento = useAutoDiscovery('https://accounts.google.com');
  const [nonce] = useState(() => randomUUID());
  const [peticion, , abrir] = useAuthRequest(
    {
      clientId: configSocial.googleWeb || 'sin-configurar',
      responseType: ResponseType.IdToken,
      scopes: ['openid', 'email', 'profile'],
      redirectUri: makeRedirectUri(),
      usePKCE: false,
      extraParams: { nonce, prompt: 'select_account' },
    },
    descubrimiento,
  );

  return {
    disponible: configSocial.googleWeb !== '' && peticion !== null,
    iniciar: async () => {
      const r = await abrir();
      if (r.type === 'success') return r.params.id_token ?? null;
      if (r.type === 'error') throw new Error(r.error?.message ?? 'google');
      return null;
    },
  };
}
