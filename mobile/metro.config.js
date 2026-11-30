// The town list ships as a gzip file (assets/towns.tsv.gz), so Metro has to treat .gz as an asset.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('gz');

module.exports = config;
