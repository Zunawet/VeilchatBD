/**
 * Accounts on this device (Settings → Account). Up to MAX_ACCOUNTS signed-in accounts; only the
 * ACTIVE one is connected (engine, calls, notifications). Each account keeps its data in its own
 * storage "slot" (see accounts/slots.ts) — slot 1 uses the original key names, so a phone that
 * had one account before multi-account support needs no migration.
 *
 * Device-wide (NOT per account): this registry, theme, interface (Veilchat / Veilgram), app lock.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const MAX_ACCOUNTS = 5;
export const SLOTS = [1, 2, 3, 4, 5] as const;

export type AccountEntry = {
  /** storage namespace 1..5 (1 = legacy key names) */
  slot: number;
  email: string;
  name: string;
  /** small profile photo for the switcher (large photos are left out of this registry) */
  avatar?: string;
  publicKey: string;
  /** false after "Log out" of this account — data stays in its slot until removed */
  signedIn: boolean;
  addedAt: number;
  lastActiveAt: number;
  /** unread chats' messages when this account was left (from its own chat list) */
  baseUnread: number;
  /** new messages found by the quiet background check since it was left */
  fresh: number;
  checkedAt: number;
};

export type SwitchPhase = 'cover' | 'loading' | 'reveal';
export type Switching = { to: Pick<AccountEntry, 'name' | 'email' | 'avatar' | 'publicKey'>; phase: SwitchPhase; reason: 'switch' | 'add' | 'logout' } | null;

type AccountsState = {
  active: number;
  list: AccountEntry[];
  /** transient: the full-screen hand-over shown while the stores swap */
  switching: Switching;
  setSwitching: (s: Switching) => void;
  upsert: (e: Partial<AccountEntry> & { slot: number }) => void;
  remove: (slot: number) => void;
};

const MAX_AVATAR_CHARS = 160_000;
export const slimAvatar = (a?: string) => (a && a.length <= MAX_AVATAR_CHARS ? a : undefined);

export const useAccounts = create<AccountsState>()(
  persist(
    (set) => ({
      active: 1,
      list: [],
      switching: null,
      setSwitching: (switching) => set({ switching }),
      upsert: (e) =>
        set((s) => {
          const i = s.list.findIndex((x) => x.slot === e.slot);
          if (i < 0) {
            const now = Date.now();
            const fresh: AccountEntry = { email: '', name: '', publicKey: '', signedIn: true, addedAt: now, lastActiveAt: now, baseUnread: 0, fresh: 0, checkedAt: 0, ...e };
            return { list: [...s.list, fresh].sort((a, b) => a.addedAt - b.addedAt) };
          }
          const next = s.list.slice();
          next[i] = { ...next[i], ...e } as AccountEntry;
          return { list: next };
        }),
      remove: (slot) => set((s) => ({ list: s.list.filter((x) => x.slot !== slot) })),
    }),
    {
      name: 'echat.accounts',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ active, list }) => ({ active, list }),
    },
  ),
);

export const signedInAccounts = (list = useAccounts.getState().list) => list.filter((a) => a.signedIn);
export const accountBadge = (a: AccountEntry) => a.baseUnread + a.fresh;
