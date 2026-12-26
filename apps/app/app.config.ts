import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Amplía app.json con lo que depende de credenciales (ver docs/acceso-google-facebook.md):
 * - Google nativo: el plugin necesita el esquema inverso del ID de cliente iOS.
 * - Facebook: la app vuelve del inicio de sesión por el esquema fb<ID de la app>.
 * - Avisos en Android (Firebase): `GOOGLE_SERVICES_JSON` es la ruta de `google-services.json`; en EAS es una
 *   variable de tipo archivo (ver docs/avisos-telefono.md).
 * Sin esas variables, la app compila igual y los botones avisan de que aún no está disponible.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const iosGoogle = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  const appFacebook = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID;

  const esquemas = [config.scheme ?? 'clinic'].flat();
  if (appFacebook) esquemas.push(`fb${appFacebook}`);

  const plugins = [...(config.plugins ?? [])];
  if (iosGoogle) {
    const esquemaInverso = iosGoogle.split('.').reverse().join('.');
    plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme: esquemaInverso }]);
  }

  const android = { ...config.android };
  if (process.env.GOOGLE_SERVICES_JSON) android.googleServicesFile = process.env.GOOGLE_SERVICES_JSON;

  return { ...config, android, name: config.name ?? 'Sanu', slug: config.slug ?? 'sanuapp', scheme: esquemas, plugins };
};
