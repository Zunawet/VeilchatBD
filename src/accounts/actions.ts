/** UI-facing account actions (shared by the Veilchat and Veilgram account lists). */
import { useMemo } from 'react';

import { MAX_ACCOUNTS, useAccounts, type AccountEntry } from '@/accounts/store';
import { beginAddAccount, entryFor, logoutInactive, removeAccount, switchAccount } from '@/accounts/switch';
import { logout } from '@/auth/session';
import { confirmAction, notice } from '@/utils/notice';

/** accounts in the order they were added (active first is the caller's choice) */
export function useAccountList() {
  const list = useAccounts((s) => s.list);
  const active = useAccounts((s) => s.active);
  return useMemo(() => {
    const sorted = [...list].sort((a, b) => a.addedAt - b.addedAt);
    const signedIn = list.filter((a) => a.signedIn).length;
    return { list: sorted, active, signedIn, full: signedIn >= MAX_ACCOUNTS };
  }, [list, active]);
}

const IN_CALL = ['Finish your call first', 'You can switch accounts after the call ends.'] as const;

/** tap on an account: switch to it, or log in again when it was logged out */
export async function openAccount(a: AccountEntry): Promise<void> {
  if (a.slot === useAccounts.getState().active) return;
  if (!a.signedIn) {
    addResult(beginAddAccount({ slot: a.slot, email: a.email }));
    return;
  }
  const r = await switchAccount(a.slot);
  if (r === 'in-call') notice(...IN_CALL);
  else if (r === 'missing') notice('Log in again', `${a.name || a.email} was logged out. Tap it to log in.`);
}

function addResult(r: ReturnType<typeof beginAddAccount>) {
  if (r === 'in-call') notice(...IN_CALL);
  else if (r === 'full') notice(`${MAX_ACCOUNTS} accounts already`, `You can be signed in to up to ${MAX_ACCOUNTS} accounts. Log out of one to add another.`);
  else if (r === 'no-slot') notice('No room for another account', `This phone keeps up to ${MAX_ACCOUNTS} accounts. Remove a logged-out account first.`);
}

export function addAccount() {
  addResult(beginAddAccount());
}

/** Log out of an account (the open one → the next signed-in account opens, or the login screen) */
export async function askLogout(a: AccountEntry): Promise<void> {
  const isActive = a.slot === useAccounts.getState().active;
  const others = useAccounts.getState().list.some((x) => x.signedIn && x.slot !== a.slot);
  const who = a.name || a.email;
  const ok = await confirmAction(
    `Log out of ${who}?`,
    isActive
      ? others
        ? 'Your other account opens next. Its chats stay encrypted on this phone and come back when you log in again.'
        : 'Its chats stay encrypted on this phone and come back when you log in again.'
      : 'It stops checking for new messages. Its chats stay on this phone until you remove it.',
    'Log Out',
  );
  if (!ok) return;
  if (isActive) await logout();
  else await logoutInactive(a.slot);
}

/** Remove an account that isn't open — deletes its chats from this phone (backups stay in the account) */
export async function askRemove(a: AccountEntry): Promise<void> {
  if (a.slot === useAccounts.getState().active) return;
  const ok = await confirmAction(
    `Remove ${a.name || a.email}?`,
    'Its chats are deleted from this phone. Your backup stays with the account, so you can log in and restore it later.',
    'Remove',
  );
  if (ok) await removeAccount(a.slot);
}

/** "Log Out" at the bottom of Settings: the open account (falls back to a plain logout if it was never listed) */
export async function askLogoutCurrent(): Promise<void> {
  const e = entryFor(useAccounts.getState().active);
  if (e) return askLogout(e);
  if (await confirmAction('Log out?', 'Your chats stay encrypted on this device and come back when you sign in again.', 'Log Out')) await logout();
}

/** total new messages waiting in the other signed-in accounts (tab-bar dots) */
export function useWaitingElsewhere(): number {
  return useAccounts((s) => s.list.reduce((n, a) => (a.slot !== s.active && a.signedIn ? n + a.baseUnread + a.fresh : n), 0));
}
