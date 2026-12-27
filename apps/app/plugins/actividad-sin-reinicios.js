const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

/**
 * Cambios del teléfono que la app atiende sin volver a crear la pantalla. Con la lista por defecto, un cambio de
 * idioma, de teclado o de tamaño de ventana la montaba otra vez y se perdía lo que se estaba haciendo, también al
 * volver de Google o Facebook. El tamaño de letra y la densidad no están: para verlos bien sí hay que recrearla.
 */
const CAMBIOS = [
  'keyboard',
  'keyboardHidden',
  'orientation',
  'screenSize',
  'smallestScreenSize',
  'screenLayout',
  'uiMode',
  'locale',
  'layoutDirection',
  'navigation',
  'touchscreen',
  'colorMode',
];

module.exports = function actividadSinReinicios(config) {
  return withAndroidManifest(config, (c) => {
    const actividad = AndroidConfig.Manifest.getMainActivityOrThrow(c.modResults);
    const puestos = (actividad.$['android:configChanges'] ?? '').split('|').filter(Boolean);
    actividad.$['android:configChanges'] = [...new Set([...puestos, ...CAMBIOS])].join('|');
    // Una sola pantalla: el enlace de vuelta entra en la que ya está abierta.
    actividad.$['android:launchMode'] = 'singleTask';
    return c;
  });
};
