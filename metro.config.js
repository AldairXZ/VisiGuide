const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Los pesos del modelo de detección se empaquetan como archivos .bin.
// Expo no los incluye por defecto, así que los añadimos a los assets resolubles.
config.resolver.assetExts = [...config.resolver.assetExts, 'bin'];

module.exports = config;
