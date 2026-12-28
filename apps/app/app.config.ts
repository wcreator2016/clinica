import { AndroidConfig, withAndroidManifest } from 'expo/config-plugins';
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

  // «Mostrar sobre otras apps» solo lo usa el menú de desarrollo. Los de almacenamiento se quedan: ya acaban en
  // Android 12, y sin ellos la cámara no abre en Android 9 o anterior.
  if (process.env.EAS_BUILD && process.env.EAS_BUILD_PROFILE !== 'development') {
    android.blockedPermissions = [...(android.blockedPermissions ?? []), 'android.permission.SYSTEM_ALERT_WINDOW'];
  }

  // APK para repartir a mano: sin las copias para emuladores y con el motor comprimido, de unos 160 MB a unos 40.
  // La de Google Play no lo necesita: Google ya le manda a cada teléfono solo lo suyo.
  if (process.env.EAS_BUILD && !['development', 'production'].includes(process.env.EAS_BUILD_PROFILE ?? '')) {
    plugins.push(['expo-build-properties', { android: { buildArchs: ['arm64-v8a', 'armeabi-v7a'], useLegacyPackaging: true } }]);
  }

  const listo: ExpoConfig = { ...config, android, name: config.name ?? 'Sanu', slug: config.slug ?? 'sanuapp', scheme: esquemas, plugins };

  // Android solo deja usar `http://` si se pide: hace falta en una APK de prueba contra la API de un computador.
  // Con la API publicada (`https://`) nunca se activa.
  if (!process.env.EXPO_PUBLIC_API_URL?.startsWith('http://')) return listo;
  return withAndroidManifest(listo, (c) => {
    AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults).$['android:usesCleartextTraffic'] = 'true';
    return c;
  });
};
