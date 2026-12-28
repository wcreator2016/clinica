const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const deSerie = config.resolver.resolveRequest;

/**
 * Las páginas `.web.tsx` no van en la app del teléfono: Expo Router las mete en el paquete aunque nunca las abra,
 * y con ellas venían el panel de administración, la portada de la web y su motor de mapas.
 */
config.resolver.resolveRequest = (contexto, modulo, plataforma) => {
  if (plataforma !== 'web' && /\.web\.[jt]sx?$/.test(modulo)) return { type: 'empty' };
  return (deSerie ?? contexto.resolveRequest)(contexto, modulo, plataforma);
};

module.exports = config;
