import { MAX_GROUP_MEMBERS, parsePayload } from '../src/p2p/protocol';
import { presenceText } from '../src/wegram/format';
import { hashPin } from '../src/auth/lockHash';
import { maskBirthday, parseBirthday, formatBirthday } from '../src/utils/date';

let ok = 0, fail = 0;
const t = (n: string, c: boolean) => { c ? ok++ : fail++; console.log(c ? 'PASS' : 'FAIL', n); };
const pid = (c: string) => c.repeat(64);
const gid = 'ab'.repeat(16);
const group = (members: { id: string; name: string }[], admin = members[0]!.id) => ({ t: 'group', g: gid, name: 'Team', admin, members, v: 1 });

t('valid group parses', parsePayload(group([{ id: pid('a'), name: 'A' }, { id: pid('b'), name: 'B' }]))?.t === 'group');
t('admin must be a member', parsePayload(group([{ id: pid('a'), name: 'A' }], pid('c'))) === null);
t('duplicate members rejected', parsePayload(group([{ id: pid('a'), name: 'A' }, { id: pid('a'), name: 'A2' }])) === null);
const big = Array.from({ length: MAX_GROUP_MEMBERS + 1 }, (_, i) => ({ id: i.toString(16).padStart(2, '0').repeat(32), name: `m${i}` }));
t(`> ${MAX_GROUP_MEMBERS} members rejected`, parsePayload(group(big)) === null);
t(`${MAX_GROUP_MEMBERS} members accepted`, parsePayload(group(big.slice(0, MAX_GROUP_MEMBERS)))?.t === 'group');
t('bad group id rejected', parsePayload({ t: 'gmsg', g: 'xyz', id: '1', ts: 1, text: 'hi', p: { name: 'A' } }) === null);
t('gmsg parses', parsePayload({ t: 'gmsg', g: gid, id: '1', ts: 1, text: 'hi', p: { name: 'A' } })?.t === 'gmsg');
t('grcpt parses', parsePayload({ t: 'grcpt', g: gid, ids: ['1'], s: 'read' })?.t === 'grcpt');
t('group typing parses', (parsePayload({ t: 'typing', on: true, g: gid }) as { g?: string } | null)?.g === gid);
t('long name truncated', (parsePayload(group([{ id: pid('a'), name: 'x'.repeat(200) }])) as { members: { name: string }[] }).members[0]!.name.length === 64);

t('pin hash salted', hashPin('1234', 's1') !== hashPin('1234', 's2'));
t('pin hash stable', hashPin('1234', 's1') === hashPin('1234', 's1') && /^[0-9a-f]{64}$/.test(hashPin('1234', 's1')));

t('birthday mask', maskBirthday('12011997') === '12/01/1997');
t('birthday parse', parseBirthday('12/01/1997') === '1997-01-12');
t('birthday invalid day', parseBirthday('31/02/2000') === null);
t('birthday future', parseBirthday('01/01/2999') === null);
t('birthday format', formatBirthday('1997-01-12') === '12/01/1997');

const ty = parsePayload({ t: 'typing', on: true, at: 1700000000123 });
t('typing keeps ordering timestamp', !!ty && ty.t === 'typing' && ty.at === 1700000000123);
const ty0 = parsePayload({ t: 'typing', on: false });
t('typing without timestamp still valid (old clients)', !!ty0 && ty0.t === 'typing' && ty0.at === undefined);
t('typing with bogus timestamp drops it', (() => { const x = parsePayload({ t: 'typing', on: true, at: 'x' }); return !!x && x.t === 'typing' && x.at === undefined; })());

const rp = parsePayload({ t: 'msg', id: '2', ts: 1, text: 'yes', p: { name: 'A' }, r: { id: '1', text: 'q'.repeat(500), name: 'B' } });
t('reply quote parses + is capped', !!rp && rp.t === 'msg' && rp.r?.id === '1' && rp.r.text.length === 200);
const rb = parsePayload({ t: 'gmsg', g: gid, id: '2', ts: 1, text: 'yes', p: { name: 'A' }, r: { id: 5 } });
t('malformed reply dropped, message kept', !!rb && rb.t === 'gmsg' && rb.r === undefined);
t('no reply (old clients) still valid', (() => { const x = parsePayload({ t: 'msg', id: '3', ts: 1, text: 'hi', p: { name: 'A' } }); return !!x && x.t === 'msg' && x.r === undefined; })());

const pg = parsePayload({ t: 'ping' });
t('plain ping (old clients) parses', !!pg && pg.t === 'ping' && pg.on === undefined && pg.ask === undefined);
const poff = parsePayload({ t: 'ping', on: false });
t('offline ping keeps on:false', !!poff && poff.t === 'ping' && poff.on === false);
const pask = parsePayload({ t: 'ping', ask: true, on: 'x' });
t('ask ping parses, bogus on dropped', !!pask && pask.t === 'ping' && pask.ask === true && pask.on === undefined);

const now = new Date(2026, 10, 26, 15, 0).getTime();
const base = { kind: 'direct' as const, typing: false, members: undefined };
t('presence: online', presenceText({ ...base, presence: 'online', lastSeen: now }, now) === 'online');
t('presence: typing wins', presenceText({ ...base, presence: 'online', typing: true }, now) === 'typing…');
t('presence: just now', presenceText({ ...base, presence: 'offline', lastSeen: now - 20_000 }, now) === 'last seen just now');
t('presence: minutes', presenceText({ ...base, presence: 'offline', lastSeen: now - 5 * 60_000 }, now) === 'last seen 5 minutes ago');
t('presence: never seen', presenceText({ ...base, presence: 'offline' }, now) === 'last seen recently');

console.log(`${ok} passed, ${fail} failed`); if (fail) process.exit(1);
