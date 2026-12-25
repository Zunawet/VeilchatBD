import { useNavigation } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { useAccounts } from '@/accounts/store';
import { useBackup } from '@/backup/manager';
import { useChats } from '@/store/chats';
import { useIdentity } from '@/store/identity';
import { useSettings } from '@/store/settings';
import { motion } from '@/theme/motion';
import { useWegram } from '@/wegram/store';

const subscribe = (cb: () => void) => useChats.persist.onFinishHydration(cb);
const snapshot = () => useChats.persist.hasHydrated();

/** true once saved chats are loaded from storage (until then lists show loading skeletons, not "No chats yet") */
export function useChatsHydrated(): boolean {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** Resolves once every persisted store has loaded from storage (startup routing must wait for this). */
export function waitForHydration(): Promise<void> {
  const stores = [useAccounts, useChats, useIdentity, useSettings, useBackup, useWegram];
  return Promise.all(
    stores.map(
      (s) =>
        new Promise<void>((resolve) => {
          if (s.persist.hasHydrated()) return resolve();
          const off = s.persist.onFinishHydration(() => {
            off();
            resolve();
          });
        }),
    ),
  ).then(() => undefined);
}

const idSub = (cb: () => void) => useIdentity.persist.onFinishHydration(cb);
const idSnap = () => useIdentity.persist.hasHydrated();

/** true once chats and the identity are loaded from storage */
export function useStoresHydrated(): boolean {
  const chats = useChatsHydrated();
  const identity = useSyncExternalStore(idSub, idSnap, idSnap);
  return chats && identity;
}

/** screens already revealed this app session open straight to content */
const revealed = new Set<string>();

/**
 * Skeleton gate for a screen: false while its data loads from storage and during its first push
 * transition (heavy lists render after the slide-in, so the animation stays smooth), then true.
 * `key` identifies the screen (e.g. `chat:<id>`); a screen revealed once this session skips the wait.
 */
export function useReveal(key: string): boolean {
  const hydrated = useStoresHydrated();
  const navigation = useNavigation();
  const [shown, setShown] = useState(() => revealed.has(key));
  useEffect(() => {
    if (shown) return;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      revealed.add(key);
      setShown(true);
    };
    const off = navigation.addListener('transitionEnd' as never, finish);
    const t = setTimeout(finish, motion.reveal);
    return () => {
      off();
      clearTimeout(t);
    };
  }, [shown, key, navigation]);
  return hydrated && shown;
}

/** forget revealed screens (sign-out / account switch) */
export function resetReveals() {
  revealed.clear();
}

const setSub = (cb: () => void) => useSettings.persist.onFinishHydration(cb);
const setSnap = () => useSettings.persist.hasHydrated();

/** true once the settings store (theme, chosen interface…) is loaded from storage */
export function useSettingsHydrated(): boolean {
  return useSyncExternalStore(setSub, setSnap, setSnap);
}
