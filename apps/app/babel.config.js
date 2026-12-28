module.exports = (api) => {
  const plataforma = api.caller((c) => c?.platform);
  return {
    presets: ['babel-preset-expo'],
    // Solo en el teléfono: la web se empaqueta como siempre.
    plugins: plataforma && plataforma !== 'web' ? ['./plugins/babel-iconos-sueltos.js'] : [],
  };
};
