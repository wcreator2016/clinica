import { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } from '@react-native-google-signin/google-signin';
import { type AccesoProveedor, configSocial } from './config';

let configurado = false;

/**
 * Google en Android e iPhone: selector nativo de cuentas. El `id_token` sale emitido para el
 * cliente web (webClientId), que es el que la API acepta junto con los demás.
 */
export function useGoogle(): AccesoProveedor {
  const disponible = configSocial.googleWeb !== '';
  return {
    disponible,
    iniciar: async () => {
      if (!configurado) {
        GoogleSignin.configure({ webClientId: configSocial.googleWeb, iosClientId: configSocial.googleIos || undefined });
        configurado = true;
      }
      try {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        // Olvida la cuenta anterior: en un teléfono compartido hay que poder elegir otra.
        await GoogleSignin.signOut().catch(() => null);
        const r = await GoogleSignin.signIn();
        return isSuccessResponse(r) ? r.data.idToken : null;
      } catch (e) {
        if (isErrorWithCode(e) && (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS)) return null;
        throw e;
      }
    },
  };
}
