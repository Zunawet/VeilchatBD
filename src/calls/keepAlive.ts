/**
 * "Always ring": the Android foreground service (modules/veil-calls) runs one never-ending headless JS
 * task. While it runs, React Native keeps JS timers alive in the background and the P2P engine stays
 * connected even after the app is swiped away — so call invites arrive and ring. If Android restarted
 * the process without the UI, the task boots the engine itself from the saved identity.
 */
import '@/p2p/polyfill';
import { AppRegistry, Platform } from 'react-native';

import { accountsReady } from '@/accounts/slots';
import { initCalls } from '@/calls/manager';
import { nativeCalls } from '@/calls/native';
import { startEngine } from '@/p2p/engine';
import { loadSecret, useIdentity } from '@/store/identity';
import { useSettings } from '@/store/settings';

export const KEEP_ALIVE_TASK = 'VeilKeepAlive';
let release: (() => void) | null = null;

type Persisted = { persist: { hasHydrated: () => boolean; onFinishHydration: (l: () => void) => () => void } };
const hydrated = (s: Persisted) =>
  s.persist.hasHydrated()
    ? Promise.resolve()
    : new Promise<void>((res) => {
        const off = s.persist.onFinishHydration(() => {
          off();
          res();
        });
      });

/** start the engine from storage when no UI did it (process restarted by Android) */
export async function bootFromStorage() {
  // the open account decides which slot the identity store reads from
  await accountsReady();
  await Promise.all([hydrated(useIdentity as unknown as Persisted), hydrated(useSettings as unknown as Persisted)]);
  const identity = useIdentity.getState().identity;
  const { signedIn } = useSettings.getState();
  if (!identity || !signedIn) return;
  const secret = await loadSecret();
  if (!secret) return;
  initCalls();
  await startEngine(secret, { name: identity.displayName, phone: identity.phone || undefined, email: identity.email || undefined }, identity.createdAt);
}

/** call once at bundle load (index.js) */
export function registerKeepAlive() {
  if (Platform.OS !== 'android') return;
  AppRegistry.registerHeadlessTask(KEEP_ALIVE_TASK, () => async () => {
    try {
      await bootFromStorage();
    } catch {
      // the UI path starts the engine too
    }
    await new Promise<void>((res) => {
      release = res;
    });
  });
}

/** true when the engine must outlive the UI (Settings → Calls → Always ring is on and running) */
export function keepEngineAlive(): boolean {
  const s = useSettings.getState();
  return Platform.OS === 'android' && s.bgCalls && s.signedIn && nativeCalls.isListening();
}

/** start / stop the service to match Settings (called on launch, on toggle, on sign-in / out) */
export function syncKeepAlive() {
  if (!nativeCalls.available) return;
  const s = useSettings.getState();
  const want = s.bgCalls && s.signedIn && !!useIdentity.getState().identity;
  if (want) nativeCalls.startListening('Veilchat', 'Ready for calls');
  else {
    release?.();
    release = null;
    nativeCalls.stopListening();
  }
}
