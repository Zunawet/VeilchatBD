/**
 * Per-account storage namespaces. Every key that belongs to an account is written as
 * `<key>` for slot 1 (the original single-account names — existing installs keep working) and
 * `<key>.s<N>` for slots 2–5. The suffix only uses characters SecureStore allows.
 *
 * Persisted zustand stores that belong to an account use `slotStorage`, which resolves the key for
 * the active slot at call time and can be paused while the app swaps accounts (so resetting a
 * store never overwrites the next account's saved data).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { StateStorage } from 'zustand/middleware';

import { useAccounts } from '@/accounts/store';

export const activeSlot = () => useAccounts.getState().active;
export const slotKey = (base: string, slot: number = activeSlot()) => (slot <= 1 ? base : `${base}.s${slot}`);

/** persisted zustand stores that belong to an account */
export const ACCOUNT_STORE_KEYS = ['echat.identity', 'echat.chats', 'echat.wegram', 'echat.backup'] as const;
/** other per-account AsyncStorage keys (engine cursor/outbox, held directory proof) */
export const ACCOUNT_PLAIN_KEYS = ['echat.p2p.cursor', 'echat.p2p.outbox', 'echat.directory.heldProof'] as const;
/** per-account secrets (SecureStore on Android, AsyncStorage on web) */
export const ACCOUNT_SECRET_KEYS = ['echat.identity.secret', 'echat.backup.master'] as const;

/* ------------------------------------------------------------------ secrets */

export async function readSecret(base: string, slot: number = activeSlot()): Promise<string | null> {
  const k = slotKey(base, slot);
  try {
    return Platform.OS === 'web' ? await AsyncStorage.getItem(k) : await SecureStore.getItemAsync(k);
  } catch {
    return null;
  }
}
export async function writeSecret(base: string, value: string, slot: number = activeSlot()): Promise<void> {
  const k = slotKey(base, slot);
  if (Platform.OS === 'web') await AsyncStorage.setItem(k, value);
  else await SecureStore.setItemAsync(k, value);
}
async function deleteSecret(base: string, slot: number) {
  const k = slotKey(base, slot);
  if (Platform.OS === 'web') await AsyncStorage.removeItem(k);
  else await SecureStore.deleteItemAsync(k);
}

/* ------------------------------------------------------------------ boot: wait for the registry */

let ready = false;
const whenReady: Promise<void> = new Promise((resolve) => {
  const done = () => {
    normalizeActive();
    ready = true;
    resolve();
  };
  if (useAccounts.persist.hasHydrated()) done();
  else {
    const off = useAccounts.persist.onFinishHydration(() => {
      off();
      done();
    });
  }
});
export const accountsReady = () => whenReady;

/**
 * An "add account" that was interrupted (app closed on the Restore screen) leaves `active` pointing
 * at a slot that never finished signing in → go back to a real account.
 */
function normalizeActive() {
  const { active, list } = useAccounts.getState();
  if (!list.length || list.some((a) => a.slot === active)) return;
  const back = [...list].filter((a) => a.signedIn).sort((a, b) => b.lastActiveAt - a.lastActiveAt)[0] ?? list[0];
  if (back) useAccounts.setState({ active: back.slot });
}

/* ------------------------------------------------------------------ zustand storage for per-account stores */

let paused = false;
/** while true, per-account stores don't write (used during an account swap) */
export function pauseSlotWrites(v: boolean) {
  paused = v;
}

export const slotStorage: StateStorage = {
  getItem: async (name) => {
    await whenReady;
    return AsyncStorage.getItem(slotKey(name));
  },
  setItem: (name, value) => {
    if (paused) return;
    if (!ready) return whenReady.then(() => (paused ? undefined : AsyncStorage.setItem(slotKey(name), value)));
    return AsyncStorage.setItem(slotKey(name), value);
  },
  removeItem: (name) => {
    if (paused) return;
    return AsyncStorage.removeItem(slotKey(name));
  },
};

/* ------------------------------------------------------------------ slot maintenance */

const ALL_PLAIN = [...ACCOUNT_STORE_KEYS, ...ACCOUNT_PLAIN_KEYS];

/** does this slot hold an identity? */
export async function slotHasData(slot: number): Promise<boolean> {
  return (await AsyncStorage.getItem(slotKey('echat.identity', slot))) !== null;
}

/** delete everything an account stored in `slot` */
export async function wipeSlot(slot: number): Promise<void> {
  await AsyncStorage.multiRemove(ALL_PLAIN.map((k) => slotKey(k, slot))).catch(() => undefined);
  await Promise.all(ACCOUNT_SECRET_KEYS.map((k) => deleteSecret(k, slot).catch(() => undefined)));
}

/** move an account's data from one slot to another (the source is wiped) */
export async function moveSlot(from: number, to: number): Promise<void> {
  if (from === to) return;
  await wipeSlot(to);
  const pairs = await AsyncStorage.multiGet(ALL_PLAIN.map((k) => slotKey(k, from)));
  const writes: [string, string][] = [];
  pairs.forEach(([, v], i) => {
    if (v !== null) writes.push([slotKey(ALL_PLAIN[i] as string, to), v]);
  });
  if (writes.length) await AsyncStorage.multiSet(writes);
  for (const k of ACCOUNT_SECRET_KEYS) {
    const v = await readSecret(k, from);
    if (v !== null) await writeSecret(k, v, to);
  }
  await wipeSlot(from);
}

/** read a JSON store of another slot without loading it (zustand persist format: { state, version }) */
export async function peekSlotStore<T>(base: (typeof ACCOUNT_STORE_KEYS)[number], slot: number): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(slotKey(base, slot));
    return raw ? ((JSON.parse(raw) as { state?: T }).state ?? null) : null;
  } catch {
    return null;
  }
}
