/**
 * Backup / restore orchestration.
 *
 * Restore (fresh install or another account on this device, right after sign-in):
 *   1. Firebase cloud backup  → restored automatically.
 *   2. Relay backup           → password accounts: decrypted with the login password;
 *                               Google accounts (or a changed password): ask for the backup password.
 * Backup: after changes (debounced), when the app goes to the background, and on every start.
 *   Cloud gets everything (up to ~6 MB compressed); relays get what fits one ~58 KB event (newest messages first).
 */
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { readSecret, slotStorage, writeSecret } from '@/accounts/slots';
import { getAccount, normalizeEmail, type AuthUser } from '@/auth/account';
import { fitsCloud, getCloudBackup, putCloudBackup } from '@/backup/cloud';
import { deriveMaster, findRelayBackups, fitsRelay, openRelayBackup, publishRelayBackup } from '@/backup/relay';
import { applySnapshot, isSnapshot, takeSnapshot, trimSnapshot, type Snapshot } from '@/backup/snapshot';
import { useChats } from '@/store/chats';
import { useIdentity } from '@/store/identity';
import { useSettings } from '@/store/settings';
import { useWegram } from '@/wegram/store';

const MASTER_KEY = 'echat.backup.master';

/* ------------------------------------------------------------------ status (shown on the Backup screen) */

export type CloudState = 'never' | 'ok' | 'unavailable' | 'error';
export type RelayState = 'never' | 'ok' | 'nokey' | 'error';

type BackupStatus = {
  cloudState: CloudState;
  cloudAt: number | null;
  relayState: RelayState;
  relayAt: number | null;
  /** messages included in the last relay backup / total (relays hold a trimmed copy) */
  relayMessages: number | null;
  totalMessages: number | null;
  running: boolean;
  patch: (p: Partial<Omit<BackupStatus, 'patch' | 'reset'>>) => void;
  reset: () => void;
};

const EMPTY = { cloudState: 'never', cloudAt: null, relayState: 'never', relayAt: null, relayMessages: null, totalMessages: null, running: false } as const;

export const useBackup = create<BackupStatus>()(
  persist(
    (set) => ({
      ...EMPTY,
      patch: (p) => set(p),
      reset: () => set({ ...EMPTY }),
    }),
    { name: 'echat.backup', storage: createJSONStorage(() => slotStorage), partialize: ({ running: _r, patch: _p, reset: _x, ...rest }) => rest },
  ),
);

/* ------------------------------------------------------------------ relay key (derived from a password; never the password itself) */

async function saveMaster(uid: string, master: Uint8Array) {
  await writeSecret(MASTER_KEY, JSON.stringify({ uid, k: bytesToHex(master) }));
}

async function loadMaster(uid: string): Promise<Uint8Array | null> {
  try {
    const raw = await readSecret(MASTER_KEY);
    const v = raw ? (JSON.parse(raw) as { uid?: string; k?: string }) : null;
    return v?.uid === uid && v.k && /^[0-9a-f]{64}$/.test(v.k) ? hexToBytes(v.k) : null;
  } catch {
    return null;
  }
}

export async function hasBackupPassword(): Promise<boolean> {
  const user = await getAccount()?.current().catch(() => null);
  return !!user && !!(await loadMaster(user.uid));
}

/* ------------------------------------------------------------------ login password hand-off (memory only) */

let pendingPassword: string | null = null;
/** login / register screens: the password doubles as the backup password for email accounts */
export function rememberLoginPassword(password: string) {
  pendingPassword = password;
}
function takePassword(): string | null {
  const p = pendingPassword;
  pendingPassword = null;
  return p;
}

/** After any password sign-in: make sure this device can write relay backups. */
export async function adoptLoginPassword(user: AuthUser): Promise<void> {
  const pw = takePassword();
  if (!pw || (await loadMaster(user.uid))) return;
  await saveMaster(user.uid, await deriveMaster(pw, user.uid));
}

/* ------------------------------------------------------------------ restore */

export type RestoreResult =
  | { kind: 'restored'; from: 'cloud' | 'relay'; at: number; chats: number }
  | { kind: 'needs-password'; reason: 'google' | 'changed' }
  | { kind: 'none' };

function parse(json: string | null, email: string): Snapshot | null {
  if (!json) return null;
  try {
    const s: unknown = JSON.parse(json);
    return isSnapshot(s) && normalizeEmail(s.email) === normalizeEmail(email) ? s : null;
  } catch {
    return null;
  }
}

async function adopt(s: Snapshot, from: 'cloud' | 'relay'): Promise<RestoreResult> {
  await applySnapshot(s);
  lastRelayAvatar = null;
  useBackup.getState().patch(from === 'cloud' ? { cloudState: 'ok', cloudAt: s.at } : { relayState: 'ok', relayAt: s.at });
  return { kind: 'restored', from, at: s.at, chats: s.chats.length };
}

/** Look for a backup of `user` and restore it. Never throws. */
export async function findAndRestore(user: AuthUser): Promise<RestoreResult> {
  const account = getAccount();
  const password = takePassword();
  try {
    const token = await account?.idToken();
    if (token) {
      const cloud = await getCloudBackup(token, user.uid);
      if (cloud.ok) useBackup.getState().patch({ cloudState: cloud.value ? 'ok' : 'never' });
      else if (cloud.reason === 'unavailable') useBackup.getState().patch({ cloudState: 'unavailable' });
      const snap = cloud.ok ? parse(cloud.value, user.email) : null;
      if (snap) {
        if (password) void deriveMaster(password, user.uid).then((m) => saveMaster(user.uid, m));
        return await adopt(snap, 'cloud');
      }
    }
    const [events, photos] = await Promise.all([findRelayBackups(user.uid), findRelayBackups(user.uid, 'avatar')]);
    if (password) {
      const master = await deriveMaster(password, user.uid);
      await saveMaster(user.uid, master);
      const snap = parse(openRelayBackup(master, events), user.email);
      if (snap) {
        const r = await adopt(snap, 'relay');
        restorePhoto(master, photos, user.email);
        return r;
      }
    }
    if (events.length) return { kind: 'needs-password', reason: password ? 'changed' : 'google' };
  } catch {
    /* offline etc. — fall through to a fresh start */
  }
  return { kind: 'none' };
}

/** Restore screen: try a typed backup password. false = wrong password / nothing found. */
export async function restoreWithPassword(user: AuthUser, password: string): Promise<boolean> {
  const master = await deriveMaster(password, user.uid);
  const [events, photos] = await Promise.all([findRelayBackups(user.uid), findRelayBackups(user.uid, 'avatar')]);
  const snap = parse(openRelayBackup(master, events), user.email);
  if (!snap) return false;
  await saveMaster(user.uid, master);
  await adopt(snap, 'relay');
  restorePhoto(master, photos, user.email);
  return true;
}

/** Backup screen: set / change the password that protects the relay backup, then back up. */
export async function setBackupPassword(password: string): Promise<boolean> {
  const user = await getAccount()?.current().catch(() => null);
  if (!user) return false;
  await saveMaster(user.uid, await deriveMaster(password, user.uid));
  await backupNow();
  return useBackup.getState().relayState === 'ok';
}

/** the relay backup had no room for the profile photo → take it from its own event */
function restorePhoto(master: Uint8Array, events: Awaited<ReturnType<typeof findRelayBackups>>, email: string) {
  if (useIdentity.getState().identity?.avatar) return;
  try {
    const json = openRelayBackup(master, events);
    const v = json ? (JSON.parse(json) as { email?: string; avatar?: string }) : null;
    if (v?.avatar?.startsWith('data:image/') && normalizeEmail(v.email ?? '') === normalizeEmail(email)) {
      useIdentity.getState().update({ avatar: v.avatar });
      lastRelayAvatar = v.avatar;
    }
  } catch {
    /* no photo backed up */
  }
}

/* ------------------------------------------------------------------ backup */

/** photo last written to its own relay event this app session (re-sent once per session: relays forget) */
let lastRelayAvatar: string | null = null;

let running: Promise<void> | null = null;
let again = false;

/** Back up now (coalesces concurrent calls). Never throws. */
export function backupNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = runBackup()
    .catch(() => undefined)
    .finally(() => {
      running = null;
      useBackup.getState().patch({ running: false });
      if (again) {
        again = false;
        void backupNow();
      }
    });
  return running;
}

const count = (s: Snapshot) => Object.values(s.messages).reduce((n, l) => n + l.length, 0);

/** account switch: forget what this session already sent for the previous account */
export function resetBackupMemory() {
  lastRelayAvatar = null;
  pendingPassword = null;
}

async function runBackup() {
  const account = getAccount();
  const me = useIdentity.getState().identity;
  if (!account || !me || !useSettings.getState().signedIn) return;
  // the user may switch accounts while this runs: never report into (or back up) the next account
  const same = () => useIdentity.getState().identity?.publicKey === me.publicKey;
  const user = await account.current();
  if (!user || normalizeEmail(user.email) !== me.email) return;
  const snap = await takeSnapshot();
  if (!snap || !same() || snap.identity.publicKey !== me.publicKey) return;
  const st = useBackup.getState();
  st.patch({ running: true });

  const token = await account.idToken();
  if (token) {
    const full = trimSnapshot(snap, fitsCloud);
    const r = await putCloudBackup(token, user.uid, JSON.stringify(full), snap.at);
    if (!same()) return;
    st.patch(r.ok ? { cloudState: 'ok', cloudAt: snap.at } : { cloudState: r.reason === 'unavailable' ? 'unavailable' : 'error' });
  }

  const master = await loadMaster(user.uid);
  if (!master) st.patch({ relayState: 'nokey' });
  else {
    const small = trimSnapshot(snap, fitsRelay);
    const ok = await publishRelayBackup(master, user.uid, JSON.stringify(small));
    if (!same()) return;
    st.patch(ok ? { relayState: 'ok', relayAt: snap.at, relayMessages: count(small), totalMessages: count(snap) } : { relayState: 'error' });
    const photo = me.avatar?.startsWith('data:image/') ? me.avatar : null;
    if (ok && photo && !small.identity.avatar && photo !== lastRelayAvatar) {
      if (await publishRelayBackup(master, user.uid, JSON.stringify({ email: me.email, avatar: photo }), 'avatar')) lastRelayAvatar = photo;
    }
  }
}

/* ------------------------------------------------------------------ change detection */

/** what a backup cares about — presence pings / typing don't count as changes */
export function backupSignature(): string {
  const { chats, messages } = useChats.getState();
  const me = useIdentity.getState().identity;
  const rows = chats
    .filter((c) => !c.demo)
    .map((c) => [c.id, c.name, c.muted, c.left, c.version, c.blocked, c.hidden, c.bubble, (c.members ?? []).length, c.unread].join(':'));
  const msgs = Object.entries(messages).map(([id, l]) => `${id}:${l.length}:${l[l.length - 1]?.id ?? ''}:${l[l.length - 1]?.status ?? ''}`);
  const wg = useWegram.getState();
  const wgSig = `${wg.saved.length}:${wg.saved[wg.saved.length - 1]?.id ?? ''}:${wg.pinned.join(',')}:${wg.archived.join(',')}`;
  const photo = me?.avatar ? `${me.avatar.length}:${me.avatar.slice(-32)}` : '';
  return [me?.publicKey, me?.displayName, photo, me?.phone, me?.birthday, me?.gender, rows.join('|'), msgs.join('|'), wgSig].join('#');
}
