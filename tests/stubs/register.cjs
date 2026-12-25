/**
 * Node test harness for code written for React Native: maps `@/x` to the compiled src
 * (TEST_OUT, default /tmp/acct) and fakes the native modules the tested files import.
 *   - react-native: Platform (OS 'android'), AppState, a few no-ops
 *   - AsyncStorage → Map on globalThis.__mem; expo-secure-store → Map on globalThis.__secure
 *   - expo-localization, expo-constants, expo-crypto (getRandomBytes via node crypto)
 */
const Module = require('module');
const path = require('path');
const nodeCrypto = require('crypto');

const OUT = process.env.TEST_OUT || '/tmp/acct';
globalThis.__mem = globalThis.__mem || new Map();
globalThis.__secure = globalThis.__secure || new Map();
globalThis.__DEV__ = false;

const mem = globalThis.__mem;
const secure = globalThis.__secure;
const asyncStorage = {
  getItem: async (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: async (k, v) => void mem.set(k, String(v)),
  removeItem: async (k) => void mem.delete(k),
  multiRemove: async (ks) => ks.forEach((k) => mem.delete(k)),
  multiGet: async (ks) => ks.map((k) => [k, mem.has(k) ? mem.get(k) : null]),
  multiSet: async (kvs) => kvs.forEach(([k, v]) => mem.set(k, String(v))),
  getAllKeys: async () => [...mem.keys()],
  clear: async () => mem.clear(),
};
asyncStorage.default = asyncStorage;

const fakes = {
  'react-native': {
    Platform: { OS: 'android', select: (o) => (o.android !== undefined ? o.android : o.default), Version: 34 },
    AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) },
    Dimensions: { get: () => ({ width: 400, height: 800, scale: 2, fontScale: 1 }) },
    StyleSheet: { create: (s) => s, hairlineWidth: 0.5 },
    AccessibilityInfo: { announceForAccessibility() {} },
    Alert: { alert() {} },
    Linking: { openURL: async () => true },
    NativeModules: {},
  },
  '@react-native-async-storage/async-storage': asyncStorage,
  'expo-secure-store': {
    getItemAsync: async (k) => (secure.has(k) ? secure.get(k) : null),
    setItemAsync: async (k, v) => void secure.set(k, String(v)),
    deleteItemAsync: async (k) => void secure.delete(k),
    AFTER_FIRST_UNLOCK: 0,
  },
  'expo-localization': { getLocales: () => [{ languageTag: 'en-US', languageCode: 'en', regionCode: 'US' }], getCalendars: () => [{ timeZone: 'UTC' }] },
  'expo-constants': { __esModule: true, default: { expoConfig: { version: require(path.join(__dirname, '../../app.json')).expo.version, extra: {} } } },
  'expo-crypto': { getRandomBytes: (n) => new Uint8Array(nodeCrypto.randomBytes(n)), getRandomValues: (a) => nodeCrypto.getRandomValues(a) },
};

const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, ...rest) {
  if (fakes[request]) return `fake:${request}`;
  if (request.startsWith('@/')) request = path.join(OUT, 'src', request.slice(2));
  return origResolve.call(this, request, parent, ...rest);
};
const origLoad = Module._load;
Module._load = function (request, parent, ...rest) {
  if (fakes[request]) return fakes[request];
  return origLoad.call(this, request, parent, ...rest);
};
