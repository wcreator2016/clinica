import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Amplía app.json con lo que depende de credenciales (ver docs/acceso-google-facebook.md):
 * - Google nativo: el plugin necesita el esquema inverso del ID de cliente iOS.
 * - Facebook: la app vuelve del inicio de sesión por el esquema fb<ID de la app>.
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

  return { ...config, name: config.name ?? 'Clinic', slug: config.slug ?? 'clinic', scheme: esquemas, plugins };
};
