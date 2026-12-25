// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Native Android/iOS sources inside node_modules are never bundled by Metro; skipping them keeps the
// file-watcher count under small inotify limits (ENOSPC in the sandbox).
// Only <pkg>/android and <pkg>/ios at a package root — JS folders named android (e.g. expo-symbols/build/android) stay visible.
const nativeDirs = /[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+[\\/](android|ios)[\\/].*/;
const existing = config.resolver.blockList;
config.resolver.blockList = existing ? [].concat(existing, nativeDirs) : nativeDirs;

module.exports = config;
