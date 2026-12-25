import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { accountsReady, readSecret, slotStorage, writeSecret } from '@/accounts/slots';
import { generateIdentity, type Identity } from '@/p2p/identity';

const SECRET_KEY = 'echat.identity.secret';

/** the identity key of the account being signed in / the active account (per slot, see accounts/slots.ts) */
const saveSecret = (value: string) => writeSecret(SECRET_KEY, value);

export async function loadSecret(): Promise<string | null> {
  await accountsReady();
  return readSecret(SECRET_KEY);
}
/** another account's identity key (quiet unread check) */
export const loadSecretFor = (slot: number) => readSecret(SECRET_KEY, slot);

type IdentityState = {
  identity: Identity | null;
  create: (displayName: string, email: string, emailVerified: boolean) => Promise<Identity>;
  /** backup restore: adopt a saved identity and its secret key */
  restore: (identity: Identity, secret: string) => Promise<void>;
  update: (patch: Partial<Pick<Identity, 'displayName' | 'emailVerified' | 'phone' | 'gender' | 'birthday' | 'avatar'>>) => void;
  reset: () => void;
};

export const useIdentity = create<IdentityState>()(
  persist(
    (set) => ({
      identity: null,
      create: async (displayName, email, emailVerified) => {
        const { identity, secret } = generateIdentity(displayName, email, emailVerified);
        await saveSecret(secret.secretKey);
        set({ identity });
        return identity;
      },
      restore: async (identity, secret) => {
        await saveSecret(secret);
        set({ identity });
      },
      update: (patch) => set((s) => (s.identity ? { identity: { ...s.identity, ...patch } } : s)),
      reset: () => set({ identity: null }),
    }),
    { name: 'echat.identity', storage: createJSONStorage(() => slotStorage) },
  ),
);
