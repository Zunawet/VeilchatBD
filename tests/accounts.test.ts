/**
 * Multi-account storage + registry. Run (inside ~/build/wechat for node_modules):
 *   tsc -p tests/tsconfig.accounts.json && TEST_OUT=/tmp/acct node -r ./tests/stubs/register.cjs /tmp/acct/tests/accounts.test.js
 */
import { accountBadge, MAX_ACCOUNTS, signedInAccounts, slimAvatar, SLOTS, useAccounts, type AccountEntry } from '../src/accounts/store';
import { accountsReady, moveSlot, pauseSlotWrites, peekSlotStore, readSecret, slotHasData, slotKey, slotStorage, wipeSlot, writeSecret } from '../src/accounts/slots';

const mem = (globalThis as unknown as { __mem: Map<string, string> }).__mem;
const secure = (globalThis as unknown as { __secure: Map<string, string> }).__secure;
let ok = 0, fail = 0;
const t = (n: string, c: boolean) => { c ? ok++ : fail++; console.log(c ? 'PASS' : 'FAIL', n); };
const entry = (slot: number, extra: Partial<AccountEntry> = {}): Partial<AccountEntry> & { slot: number } => ({ slot, email: `u${slot}@x.dev`, name: `User ${slot}`, publicKey: String(slot).repeat(64), addedAt: slot, ...extra });

(async () => {
  // registry hydrates from storage; an interrupted "add account" (active slot not in the list) falls back
  mem.set('echat.accounts', JSON.stringify({ state: { active: 4, list: [entry(1, { signedIn: true, lastActiveAt: 10 }), entry(2, { signedIn: true, lastActiveAt: 50 }), entry(3, { signedIn: false, lastActiveAt: 99 })] }, version: 0 }));
  await useAccounts.persist.rehydrate();
  await accountsReady();
  t('interrupted add → most recent signed-in account', useAccounts.getState().active === 2);

  t('max 5 accounts, 5 slots', MAX_ACCOUNTS === 5 && SLOTS.length === 5);
  t('slot 1 keeps legacy key', slotKey('echat.chats', 1) === 'echat.chats');
  t('slot 3 suffix', slotKey('echat.chats', 3) === 'echat.chats.s3');
  t('suffix is SecureStore-safe', /^[A-Za-z0-9._-]+$/.test(slotKey('echat.identity.secret', 5)));
  t('default slot = active', slotKey('echat.wegram') === 'echat.wegram.s2');

  // per-account zustand storage follows the active slot
  await slotStorage.setItem('echat.chats', 'B');
  t('write goes to active slot', mem.get('echat.chats.s2') === 'B' && !mem.has('echat.chats'));
  useAccounts.setState({ active: 1 });
  await slotStorage.setItem('echat.chats', 'A');
  t('slot 1 write uses legacy key', mem.get('echat.chats') === 'A');
  t('read follows active slot', (await slotStorage.getItem('echat.chats')) === 'A');
  useAccounts.setState({ active: 2 });
  t('switch back reads other data', (await slotStorage.getItem('echat.chats')) === 'B');
  pauseSlotWrites(true);
  await slotStorage.setItem('echat.chats', 'RESET');
  await slotStorage.removeItem('echat.chats');
  pauseSlotWrites(false);
  t('paused during swap: no overwrite / delete', mem.get('echat.chats.s2') === 'B');

  // secrets are per slot
  await writeSecret('echat.identity.secret', 'sec1', 1);
  await writeSecret('echat.identity.secret', 'sec2', 2);
  t('secrets isolated', (await readSecret('echat.identity.secret', 1)) === 'sec1' && (await readSecret('echat.identity.secret', 2)) === 'sec2');
  t('secret slot 2 key', secure.get('echat.identity.secret.s2') === 'sec2');

  // peek + move + wipe
  mem.set('echat.identity.s2', JSON.stringify({ state: { identity: { displayName: 'Jane' } }, version: 0 }));
  mem.set('echat.p2p.cursor.s2', '1700000000');
  const peek = await peekSlotStore<{ identity: { displayName: string } }>('echat.identity', 2);
  t('peek other slot without loading', peek?.identity.displayName === 'Jane');
  t('slotHasData', (await slotHasData(2)) && !(await slotHasData(5)));
  await moveSlot(2, 5);
  t('move: data in new slot', mem.get('echat.identity.s5') !== undefined && mem.get('echat.chats.s5') === 'B' && mem.get('echat.p2p.cursor.s5') === '1700000000');
  t('move: secret moved', (await readSecret('echat.identity.secret', 5)) === 'sec2');
  t('move: source wiped', !mem.has('echat.identity.s2') && !mem.has('echat.chats.s2') && !secure.has('echat.identity.secret.s2'));
  await wipeSlot(5);
  t('wipe clears everything', ![...mem.keys()].some((k) => k.endsWith('.s5')) && !secure.has('echat.identity.secret.s5'));
  t('wipe leaves slot 1 alone', mem.get('echat.chats') === 'A' && secure.get('echat.identity.secret') === 'sec1');

  // registry helpers
  const s = useAccounts.getState();
  s.upsert(entry(4, { addedAt: 0 }));
  t('upsert new defaults signedIn + sorted by addedAt', useAccounts.getState().list[0]?.slot === 4 && useAccounts.getState().list[0]?.signedIn === true);
  s.upsert({ slot: 4, baseUnread: 3, fresh: 2 });
  const e4 = useAccounts.getState().list.find((a) => a.slot === 4)!;
  t('upsert merges', e4.email === 'u4@x.dev' && accountBadge(e4) === 5);
  t('signedInAccounts skips logged-out', signedInAccounts().map((a) => a.slot).sort().join() === '1,2,4');
  s.remove(4);
  t('remove', !useAccounts.getState().list.some((a) => a.slot === 4));
  t('slimAvatar drops huge photos', slimAvatar('x'.repeat(200_000)) === undefined && slimAvatar('data:img') === 'data:img');
  await new Promise((r) => setTimeout(r, 20));
  const saved = JSON.parse(mem.get('echat.accounts') || '{}') as { state: { active: number; list: unknown[]; switching?: unknown } };
  t('registry persists active+list only', saved.state.active === 2 && Array.isArray(saved.state.list) && !('switching' in saved.state));

  console.log(`\n${ok} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
