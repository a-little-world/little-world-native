const { DEFAULT_SOURCE_SKIPS, SourceSkips } = require('expo/fingerprint');

// leave out what doesn't change native code (versions, per-upload build numbers, npm scripts,
// .gitignore, build machine settings), so every binary of one native state receives the same OTA updates
/** @type {import('expo/fingerprint').Config} */
module.exports = {
  ignorePaths: ['eas.json'],
  sourceSkips:
    DEFAULT_SOURCE_SKIPS |
    SourceSkips.ExpoConfigVersions |
    SourceSkips.PackageJsonScriptsAll |
    SourceSkips.GitIgnore,
};
