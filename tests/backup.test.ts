import { bytesToHex, randomBytes } from '@noble/hashes/utils.js';
import { finalizeEvent, generateSecretKey } from 'nostr-tools/pure';
import { SimplePool } from 'nostr-tools/pool';

import { openText, sealText } from '../src/backup/codec';
import { isSnapshot, trimSnapshot, type Snapshot } from '../src/backup/format';
import { backupTag, deriveMaster, findRelayBackups, fitsRelay, openRelayBackup, publishRelayBackup, RELAY_MAX_CONTENT } from '../src/backup/relay';
import { RELAYS } from '../src/p2p/relays';
import type { Message } from '../src/store/types';

let ok = 0, fail = 0;
const t = (n: string, c: boolean) => { c ? ok++ : fail++; console.log(c ? 'PASS' : 'FAIL', n); };

async function main() {
  // ---- codec
  const k = randomBytes(32);
  const blob = sealText(k, 'hello 👋 backup');
  t('codec round trip', openText(k, blob) === 'hello 👋 backup');
  let threw = false; try { openText(randomBytes(32), blob); } catch { threw = true; }
  t('wrong key throws', threw);
  const raw = atob(blob); const tam = btoa(raw.slice(0, 30) + String.fromCharCode(raw.charCodeAt(30) ^ 1) + raw.slice(31));
  threw = false; try { openText(k, tam); } catch { threw = true; }
  t('tampered blob throws', threw);
  const big = 'x'.repeat(3_000_000);
  const t0 = Date.now(); const bb = sealText(k, big); const ok3 = openText(k, bb) === big;
  t(`3 MB round trip (${Date.now() - t0} ms)`, ok3);

  // ---- snapshot trimming
  const peers = ['a', 'b', 'c'].map((c) => c.repeat(64));
  const messages: Record<string, Message[]> = {};
  let ts = 1_700_000_000_000;
  for (let i = 0; i < 3000; i++) {
    const chatId = peers[i % 3];
    (messages[chatId] ??= []).push({ id: `m${i}`, chatId, from: i % 2 ? 'me' : chatId, kind: 'text', text: `msg ${i} ${bytesToHex(randomBytes(12))}`, ts: ts++, status: 'read' });
  }
  const snap: Snapshot = {
    v: 1, at: Date.now(), email: 'a@example.com', secret: bytesToHex(randomBytes(32)),
    identity: { publicKey: 'f'.repeat(64), boxPublicKey: 'e'.repeat(64), displayName: 'A', email: 'a@example.com', emailVerified: true, createdAt: 1 },
    avatarData: btoa(String.fromCharCode(...randomBytes(15_000))),
    chats: peers.map((p) => ({ id: p, peerId: p, name: p.slice(0, 4), unread: 0, presence: 'offline' as const, typing: false })),
    messages,
  };
  t('isSnapshot accepts', isSnapshot(JSON.parse(JSON.stringify(snap))));
  t('isSnapshot rejects junk', !isSnapshot({ v: 1, secret: 'zz' }) && !isSnapshot(null));
  const small = trimSnapshot(snap, fitsRelay);
  const n = Object.values(small.messages).flat().length;
  t(`trimmed fits one relay event (${n} of 3000 msgs, ${JSON.stringify(small).length} chars of JSON)`, fitsRelay(JSON.stringify(small)) && n > 300 && n < 3000);
  t('trim keeps every chat', small.chats.length === 3);
  t('trim drops photo first', small.avatarData === undefined);
  const withPhoto: Snapshot = { ...snap, avatarData: undefined, identity: { ...snap.identity, avatar: 'data:image/jpeg;base64,' + btoa(String.fromCharCode(...randomBytes(28_000))) } };
  const smallP = trimSnapshot(withPhoto, fitsRelay);
  t('trim drops a data-URI photo from the identity (kept in its own event)', smallP.identity.avatar === undefined && fitsRelay(JSON.stringify(smallP)));
  t('photo fits its own relay event', fitsRelay(JSON.stringify({ email: 'a@example.com', avatar: withPhoto.identity.avatar })));
  t('untrimmed snapshot keeps the photo', trimSnapshot(withPhoto, () => true).identity.avatar === withPhoto.identity.avatar);
  t('trim keeps the newest message', Object.values(small.messages).flat().some((m) => m.id === 'm2999'));
  t('trim drops the oldest message', !Object.values(small.messages).flat().some((m) => m.id === 'm0'));
  t('no trim when it fits', trimSnapshot(snap, () => true) === snap);
  const enc = sealText(k, JSON.stringify(small));
  t(`trimmed ciphertext fits relay limit (${enc.length} ≤ ${RELAY_MAX_CONTENT})`, enc.length <= RELAY_MAX_CONTENT);

  // ---- relay backup, live
  const uid = 'test-' + bytesToHex(randomBytes(8));
  const t1 = Date.now(); const master = await deriveMaster('correct horse battery', uid);
  console.log(`  scrypt derive: ${Date.now() - t1} ms`);
  t('derive is deterministic', bytesToHex(await deriveMaster('correct horse battery', uid)) === bytesToHex(master));
  t('salted by account', bytesToHex(await deriveMaster('correct horse battery', uid + 'x')) !== bytesToHex(master));
  const json = JSON.stringify(small);
  t('publish to relays', await publishRelayBackup(master, uid, json));
  // a stranger publishes junk under the same tag
  const pool = new SimplePool();
  const spoof = finalizeEvent({ kind: 30078, created_at: Math.floor(Date.now() / 1000) + 5, tags: [['d', backupTag(uid)]], content: 'AAAA' }, generateSecretKey());
  await Promise.allSettled(pool.publish([...RELAYS], spoof)); pool.close([...RELAYS]);
  await new Promise((r) => setTimeout(r, 1500));
  const events = await findRelayBackups(uid);
  t(`found events by tag (${events.length})`, events.length >= 2);
  t('right password restores exact JSON', openRelayBackup(master, events) === json);
  t('wrong password finds nothing', openRelayBackup(await deriveMaster('wrong password!', uid), events) === null);
  const photoJson = JSON.stringify({ email: 'a@example.com', avatar: withPhoto.identity.avatar });
  t('publish photo to its own slot', await publishRelayBackup(master, uid, photoJson, 'avatar'));
  await new Promise((r) => setTimeout(r, 1500));
  t('photo slot restores the photo', openRelayBackup(master, await findRelayBackups(uid, 'avatar')) === photoJson);
  t('slots are separate', backupTag(uid) !== backupTag(uid, 'avatar') && openRelayBackup(master, await findRelayBackups(uid)) === json);
  t('unknown account has no backup', (await findRelayBackups('nobody-' + bytesToHex(randomBytes(8)))).length === 0);

  console.log(`${ok} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
void main();
