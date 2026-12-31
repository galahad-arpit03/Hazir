const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const config = getDefaultConfig(__dirname);
// The trial uses the main app's own shape rules, so that both decide in the same way.
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, '../app/src/lib')];

module.exports = config;
