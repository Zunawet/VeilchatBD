/**
 * Switching between accounts on this phone (Settings → Account).
 *
 * A switch: cover the screen (SwitchOverlay) → leave the current account (remember its unread
 * count, stop the engine) → swap every per-account store to the other slot → open its chats →
 * reveal. The engine and the backup scheduler restart by themselves because they are keyed on the
 * identity's public key. Nothing asks for a password: each account's Firebase session lives in its
 * own slot (auth/account.ts) and its keys in its own SecureStore entries (accounts/slots.ts).
 *
 * Adding an account: the login screen opens in "add" mode for a free slot; once Firebase says who
 * it is, the app swaps to that slot and the normal Restore / fresh-start flow fills it.
 */
import { router } from 'expo-router';

import { accountsReady, moveSlot, pauseSlotWrites, slotHasData, wipeSlot } from '@/accounts/slots';
import { MAX_ACCOUNTS, SLOTS, signedInAccounts, slimAvatar, useAccounts, type AccountEntry, type Switching } from '@/accounts/store';
import { getAccount, setSignInSlot } from '@/auth/account';
import { backupNow, resetBackupMemory, useBackup } from '@/backup/manager';
import { useCall } from '@/calls/manager';
import { resetReveals } from '@/hooks/useHydrated';
import { stopEngine } from '@/p2p/engine';
import { useChats } from '@/store/chats';
import { useIdentity } from '@/store/identity';
import { useSettings } from '@/store/settings';
import { normalizeEmail } from '@/utils/email';
import { chatsHome } from '@/wegram/mode';
import { useWegram } from '@/wegram/store';

export const SWITCH_COVER_MS = 220;
const SWITCH_HOLD_MS = 380;
/** temporary slot used only while swapping two accounts' data (never listed) */
const SCRATCH_SLOT = 9;
export const SWITCH_REVEAL_MS = 320;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const accounts = () => useAccounts.getState();
export const entryFor = (slot: number) => accounts().list.find((a) => a.slot === slot);
export const callInProgress = () => {
  const c = useCall.getState().call;
  return !!c && c.phase !== 'ended';
};

let busy = false;
export const isSwitching = () => busy;

const switchedListeners = new Set<() => void>();
/** fires after every completed switch (the quiet checker re-runs for the account just left) */
export function onAccountSwitched(l: () => void) {
  switchedListeners.add(l);
  return () => {
    switchedListeners.delete(l);
  };
}

/* ------------------------------------------------------------------ registry ↔ the open account */

/** unread messages of the open account (what its badge shows once you leave it) */
function unreadNow(): number {
  return useChats
    .getState()
    .chats.filter((c) => !c.demo && !c.muted && !c.blocked && !c.hidden)
    .reduce((n, c) => n + (c.unread || 0), 0);
}

/** keep the active account's registry row in step with its identity (name, photo, sign-in state) */
export function syncActiveEntry() {
  if (busy || adding?.entered) return;
  const me = useIdentity.getState().identity;
  const { signedIn } = useSettings.getState();
  if (!me?.email) return;
  const { active, list, upsert } = accounts();
  const row = list.find((a) => a.slot === active);
  if (!row && !signedIn) return;
  if (row && row.publicKey && row.publicKey !== me.publicKey && row.email !== me.email) return;
  upsert({ slot: active, email: me.email, name: me.displayName, avatar: slimAvatar(me.avatar), publicKey: me.publicKey, signedIn: row ? row.signedIn || signedIn : true, lastActiveAt: Date.now() });
}

/** in-memory stores back to empty (no storage writes while paused) and read `slot`'s saved data */
async function swapStores(slot: number) {
  pauseSlotWrites(true);
  useChats.setState(useChats.getInitialState(), true);
  useIdentity.setState(useIdentity.getInitialState(), true);
  useWegram.setState(useWegram.getInitialState(), true);
  useBackup.setState(useBackup.getInitialState(), true);
  useAccounts.setState({ active: slot });
  pauseSlotWrites(false);
  await Promise.all([useIdentity.persist.rehydrate(), useChats.persist.rehydrate(), useWegram.persist.rehydrate(), useBackup.persist.rehydrate()]);
}

function setPhase(to: Switching) {
  accounts().setSwitching(to);
}

async function cover(e: Pick<AccountEntry, 'name' | 'email' | 'avatar' | 'publicKey'>, reason: NonNullable<Switching>['reason']) {
  setPhase({ to: { name: e.name, email: e.email, avatar: e.avatar, publicKey: e.publicKey }, phase: 'cover', reason });
  await sleep(SWITCH_COVER_MS);
}

async function reveal() {
  const s = accounts().switching;
  if (s) setPhase({ ...s, phase: 'reveal' });
  await sleep(SWITCH_REVEAL_MS);
  setPhase(null);
}

/** leaving the open account: remember what's unread there, disconnect it */
function leaveActive() {
  const { active, upsert } = accounts();
  if (entryFor(active)) upsert({ slot: active, baseUnread: unreadNow(), fresh: 0, checkedAt: Date.now(), lastActiveAt: Date.now() });
  stopEngine();
  resetBackupMemory();
  resetReveals();
}

/* ------------------------------------------------------------------ switch */

export type SwitchResult = 'ok' | 'busy' | 'in-call' | 'missing';

export async function switchAccount(slot: number, reason: 'switch' | 'logout' = 'switch'): Promise<SwitchResult> {
  await accountsReady();
  if (busy || adding) return 'busy';
  if (slot === accounts().active) return 'ok';
  if (callInProgress()) return 'in-call';
  const to = entryFor(slot);
  if (!to?.signedIn) return 'missing';
  busy = true;
  try {
    await cover(to, reason);
    if (reason === 'switch') leaveActive();
    else {
      stopEngine();
      resetBackupMemory();
      resetReveals();
    }
    const s = accounts().switching;
    if (s) setPhase({ ...s, phase: 'loading' });
    const started = Date.now();
    await swapStores(slot);
    useSettings.getState().setSignedIn(true);
    accounts().upsert({ slot, baseUnread: 0, fresh: 0, lastActiveAt: Date.now() });
    await sleep(Math.max(0, SWITCH_HOLD_MS - (Date.now() - started)));
    goHome();
    await reveal();
  } finally {
    busy = false;
    accounts().setSwitching(null);
  }
  switchedListeners.forEach((l) => l());
  return 'ok';
}

/* ------------------------------------------------------------------ add account */

type Adding = { slot: number; from: number; entered: boolean };
let adding: Adding | null = null;
/** true while the login / restore screens are adding another account */
export const addingAccount = () => !!adding;
/** the account the user came from while adding another ("Stay on {name}") */
export const addingFrom = () => (adding ? entryFor(adding.from) : undefined);

function slotForNew(): number | null {
  const used = new Set(accounts().list.map((a) => a.slot));
  return SLOTS.find((s) => !used.has(s)) ?? null;
}

export type AddResult = 'ok' | 'full' | 'no-slot' | 'in-call' | 'busy';

/** Settings → Account → Add account (or tap a signed-out account: `slot` = its slot, `email` pre-filled) */
export function beginAddAccount(opts?: { slot?: number; email?: string }): AddResult {
  if (busy || adding) return 'busy';
  if (callInProgress()) return 'in-call';
  if (signedInAccounts().length >= MAX_ACCOUNTS) return 'full';
  const slot = opts?.slot ?? slotForNew();
  if (!slot) return 'no-slot';
  adding = { slot, from: accounts().active, entered: false };
  setSignInSlot(slot);
  router.push({ pathname: '/login', params: opts?.email ? { add: '1', email: opts.email } : { add: '1' } });
  return 'ok';
}

/**
 * Back / Cancel during "Add account": everything returns to the account that was active.
 * Resolves true when it already navigated (it had switched over), false when the caller should
 * just leave the sign-in screens.
 */
export async function cancelAddAccount(): Promise<boolean> {
  const a = adding;
  if (!a) return false;
  adding = null;
  setSignInSlot(null);
  const keep = entryFor(a.slot);
  if (!keep?.signedIn) await getAccount(a.slot)?.signOut().catch(() => undefined);
  if (!a.entered) return false;
  // signed in and already moved over, then backed out of the Restore screen
  busy = true;
  try {
    const back = entryFor(a.from);
    if (back) await cover(back, 'switch');
    stopEngine();
    resetBackupMemory();
    resetReveals();
    if (!keep) await wipeSlot(a.slot);
    await swapStores(a.from);
    useSettings.getState().setSignedIn(true);
    goHome();
    await reveal();
  } finally {
    busy = false;
    accounts().setSwitching(null);
  }
  return true;
}

/** Restore "back" / verify-email "use another account": true when an add was cancelled (go to the chats) */
export async function abandonSignIn(): Promise<boolean> {
  if (!adding) return false;
  if (!(await cancelAddAccount())) leaveSignIn();
  return true;
}

/**
 * Land on the chats of the open account. Pops pushed screens (login / restore opened from
 * Settings) back to the tabs instead of stacking a second copy of them.
 */
export function goHome(href: Parameters<typeof router.replace>[0] = chatsHome()) {
  try {
    if (router.canDismiss()) {
      router.dismissAll();
      if (href !== chatsHome()) router.push(href);
      else router.replace(href);
      return;
    }
  } catch {
    // fall through
  }
  router.replace(href);
}

/** close the sign-in screens and land back on the chats of the account we stayed on */
export function leaveSignIn() {
  goHome();
}

export type RouteResult = { kind: 'same' } | { kind: 'restore' } | { kind: 'done' };

/**
 * Right after Firebase sign-in (login, register, Google, verify-email). Decides which slot the
 * account lives in and moves the app there:
 *   - adding and it's an account already signed in here → just switch to it;
 *   - its data is in another (signed-out) slot → move that data to the slot holding the session;
 *   - plain login after "Log out" with a different email → the logged-out account's data moves to
 *     a free slot so nothing is overwritten.
 * Returns 'same' when the identity in the (new) active slot already belongs to this email.
 */
export async function routeSignIn(emailRaw: string): Promise<RouteResult> {
  await accountsReady();
  const email = normalizeEmail(emailRaw);
  const a = adding;
  const { list, active } = accounts();
  const known = list.find((x) => x.email === email);

  if (a) {
    if (known && known.slot === a.from) {
      // signed in to the account that's already open: nothing to add, just go back to it
      if (!(await cancelAddAccount())) leaveSignIn();
      return { kind: 'done' };
    }
    if (known && known.signedIn && known.slot !== a.slot) {
      await getAccount(a.slot)?.signOut().catch(() => undefined);
      adding = null;
      setSignInSlot(null);
      await switchAccount(known.slot);
      return { kind: 'done' };
    }
    busy = true;
    try {
      await cover({ name: known?.name || email.split('@')[0] || email, email, avatar: known?.avatar, publicKey: known?.publicKey ?? '' }, 'add');
      leaveActive();
      if (known && known.slot !== a.slot) {
        // its data sits in another slot: bring it to the slot that holds the Firebase session
        await moveSlot(known.slot, a.slot);
        accounts().remove(known.slot);
      }
      const s = accounts().switching;
      if (s) setPhase({ ...s, phase: 'loading' });
      await swapStores(a.slot);
      a.entered = true;
    } finally {
      busy = false;
    }
    const me = useIdentity.getState().identity;
    return me && me.email === email ? { kind: 'same' } : { kind: 'restore' };
  }

  // plain sign-in (first login, or after logging out of the only open account)
  const me = useIdentity.getState().identity;
  if (!me || me.email === email) return me ? { kind: 'same' } : { kind: 'restore' };
  if (known && known.slot !== active) {
    // that account's data is in another slot; this Firebase session is in the active slot → move it here
    const old = entryFor(active);
    const hasOld = old !== undefined || (await slotHasData(active));
    const spare = slotForNew();
    const from = known.slot;
    if (hasOld && spare) {
      await moveSlot(active, spare);
      await moveSlot(from, active);
      accounts().remove(active);
      accounts().remove(from);
      if (old) accounts().upsert({ ...old, slot: spare, signedIn: false });
    } else if (hasOld) {
      // all slots taken: swap the two accounts' data (nothing is deleted)
      await moveSlot(active, SCRATCH_SLOT);
      await moveSlot(from, active);
      await moveSlot(SCRATCH_SLOT, from);
      accounts().remove(active);
      accounts().remove(from);
      if (old) accounts().upsert({ ...old, slot: from, signedIn: false });
    } else {
      await moveSlot(from, active);
      accounts().remove(from);
    }
  } else {
    // a new account: keep the logged-out one's chats in a free slot
    const old = entryFor(active) ?? { slot: active, email: me.email, name: me.displayName, publicKey: me.publicKey, addedAt: Date.now(), lastActiveAt: Date.now(), baseUnread: 0, fresh: 0, checkedAt: 0, signedIn: false };
    const spare = slotForNew();
    if (spare && (await slotHasData(active))) {
      await moveSlot(active, spare);
      accounts().remove(active);
      accounts().upsert({ ...old, slot: spare, signedIn: false, avatar: slimAvatar(me.avatar) });
    }
  }
  stopEngine();
  await swapStores(active);
  const now = useIdentity.getState().identity;
  return now && now.email === email ? { kind: 'same' } : { kind: 'restore' };
}

/** last step of a sign-in: the account is in, list it and drop the cover */
export async function registerSignedIn(): Promise<void> {
  const me = useIdentity.getState().identity;
  const { active, upsert } = accounts();
  if (me) upsert({ slot: active, email: me.email, name: me.displayName, avatar: slimAvatar(me.avatar), publicKey: me.publicKey, signedIn: true, lastActiveAt: Date.now(), baseUnread: 0, fresh: 0 });
  const was = adding;
  adding = null;
  setSignInSlot(null);
  if (was) switchedListeners.forEach((l) => l());
}

/** drop the switch cover once the next screen is up (after an add) */
export async function revealIfCovered(): Promise<void> {
  if (accounts().switching && !busy) await reveal();
}

/* ------------------------------------------------------------------ log out / remove */

const LOGOUT_BACKUP_MS = 4000;

/**
 * Log out of the open account. Another signed-in account → switch to it (most recently used);
 * otherwise the login screen, like before multi-account.
 * Returns the slot switched to, or null when the login screen opened.
 */
export async function logoutActive(): Promise<number | null> {
  await Promise.race([backupNow(), sleep(LOGOUT_BACKUP_MS)]);
  const { active, upsert } = accounts();
  if (entryFor(active)) upsert({ slot: active, signedIn: false, baseUnread: 0, fresh: 0, lastActiveAt: Date.now() });
  await getAccount(active)?.signOut().catch(() => undefined);
  const next = signedInAccounts()
    .filter((x) => x.slot !== active)
    .sort((x, y) => y.lastActiveAt - x.lastActiveAt)[0];
  if (next && (await switchAccount(next.slot, 'logout')) === 'ok') return next.slot;
  stopEngine();
  resetReveals();
  useSettings.getState().setSignedIn(false);
  return null;
}

/** Log out of an account that isn't open (it stops being checked; its data stays) */
export async function logoutInactive(slot: number): Promise<void> {
  if (slot === accounts().active) return;
  accounts().upsert({ slot, signedIn: false, baseUnread: 0, fresh: 0 });
  await getAccount(slot)?.signOut().catch(() => undefined);
}

/** Remove an account that isn't open: signs it out and deletes its data from this phone */
export async function removeAccount(slot: number): Promise<void> {
  if (slot === accounts().active) return;
  await getAccount(slot)?.signOut().catch(() => undefined);
  await wipeSlot(slot);
  accounts().remove(slot);
}
