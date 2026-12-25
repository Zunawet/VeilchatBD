/**
 * Quiet unread check for accounts that aren't active (Settings → Account badges).
 *
 * Every few minutes while the app is open, each other signed-in account's inbox is read ONCE from
 * its saved cursor (no live subscription, nothing is marked delivered or read, the cursor is not
 * moved). Its messages are counted, never stored — they load for real when the user switches
 * (relays keep them for 30 days). Inactive accounts never ring or notify.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { bytesToHex } from '@noble/hashes/utils.js';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { slotKey } from '@/accounts/slots';
import { useAccounts, type AccountEntry } from '@/accounts/store';
import { isSwitching, onAccountSwitched, syncActiveEntry } from '@/accounts/switch';
import { keysFromSecretHex, open } from '@/p2p/crypto';
import { ENGINE_CURSOR_KEY } from '@/p2p/engine';
import { parsePayload } from '@/p2p/protocol';
import { queryInbox } from '@/p2p/transport';
import { loadSecretFor, useIdentity } from '@/store/identity';
import { useSettings } from '@/store/settings';

export const CHECK_EVERY_MS = 3 * 60_000;
const FIRST_CHECK_MS = 12_000;

/** count new messages (1:1, group, missed calls) waiting for `a` since it was last active */
export async function countWaiting(a: AccountEntry): Promise<number | null> {
  const secret = await loadSecretFor(a.slot);
  if (!secret) return null;
  const keys = keysFromSecretHex(secret);
  const peerId = bytesToHex(keys.edPublic);
  const saved = Number(await AsyncStorage.getItem(slotKey(ENGINE_CURSOR_KEY, a.slot)));
  const since = (Number.isFinite(saved) && saved > 0 ? saved : Math.floor(a.lastActiveAt / 1000)) + 1;
  const events = await queryInbox(peerId, since);
  const ids = new Set<string>();
  for (const ev of events) {
    const opened = open(keys, ev.content);
    if (!opened || opened.from === peerId) continue;
    const p = parsePayload(opened.payload);
    if (!p) continue;
    if (p.t === 'msg' || p.t === 'gmsg') ids.add(p.id);
    else if (p.t === 'call' && p.k === 'missed') ids.add(`call:${p.c}`);
  }
  return ids.size;
}

let running = false;

/** check every other signed-in account (force = ignore the per-account interval) */
export async function checkOtherAccounts(force = false): Promise<void> {
  if (running || isSwitching()) return;
  running = true;
  try {
    const { list, active } = useAccounts.getState();
    const due = list.filter((a) => a.signedIn && a.slot !== active && (force || Date.now() - a.checkedAt >= CHECK_EVERY_MS - 5000));
    for (const a of due) {
      const n = await countWaiting(a).catch(() => null);
      if (isSwitching() || useAccounts.getState().active !== active) return;
      if (n !== null) useAccounts.getState().upsert({ slot: a.slot, fresh: n, checkedAt: Date.now() });
    }
  } finally {
    running = false;
  }
}

/** root layout: registry sync + periodic quiet checks while the app is in the foreground */
export function useAccountsKeeper() {
  const identity = useIdentity((s) => s.identity);
  const signedIn = useSettings((s) => s.signedIn);
  const others = useAccounts((s) => s.list.filter((a) => a.signedIn && a.slot !== s.active).length);

  useEffect(() => {
    syncActiveEntry();
  }, [identity, signedIn]);

  useEffect(() => {
    if (!others) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer) return;
      timer = setInterval(() => void checkOtherAccounts(), CHECK_EVERY_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const first = setTimeout(() => void checkOtherAccounts(), FIRST_CHECK_MS);
    start();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        start();
        void checkOtherAccounts();
      } else stop();
    });
    const off = onAccountSwitched(() => setTimeout(() => void checkOtherAccounts(true), FIRST_CHECK_MS));
    return () => {
      clearTimeout(first);
      stop();
      sub.remove();
      off();
    };
  }, [others]);
}
