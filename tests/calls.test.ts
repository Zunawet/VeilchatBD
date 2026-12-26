import { MAX_CALL_PEOPLE, parsePayload } from '../src/p2p/protocol';
import { compareVersions, notesFor, CHANGELOG } from '../src/data/changelog';
import { STUN_SERVERS, ICE_SERVERS } from '../src/calls/config';

let ok = 0, fail = 0;
const t = (n: string, c: boolean) => { c ? ok++ : fail++; console.log(c ? 'PASS' : 'FAIL', n); };
const pid = (c: string) => c.repeat(64);
const cid = 'ab'.repeat(16);
const gid = 'cd'.repeat(16);
const p = (o: Record<string, unknown>) => parsePayload({ t: 'call', c: cid, ...o }) as Record<string, unknown> | null;

// invite
t('invite 1:1 parses', p({ k: 'invite', v: true, m: [pid('a'), pid('b')], at: 1 })?.k === 'invite');
t('group invite parses', p({ k: 'invite', v: false, m: [pid('a'), pid('b'), pid('c')], g: gid, at: 1 })?.g === gid);
t(`invite > ${MAX_CALL_PEOPLE} people rejected`, p({ k: 'invite', v: false, m: ['a', 'b', 'c', 'd', 'e'].map(pid), at: 1 }) === null);
t(`invite ${MAX_CALL_PEOPLE} people accepted`, p({ k: 'invite', v: false, m: ['a', 'b', 'c', 'd'].map(pid), at: 1 }) !== null);
t('invite needs 2+ people', p({ k: 'invite', v: false, m: [pid('a')], at: 1 }) === null);
t('invite duplicate people rejected', p({ k: 'invite', v: false, m: [pid('a'), pid('a')], at: 1 }) === null);
t('invite bad peer id rejected', p({ k: 'invite', v: false, m: [pid('a'), 'xyz'], at: 1 }) === null);
t('invite needs boolean v', p({ k: 'invite', v: 'yes', m: [pid('a'), pid('b')], at: 1 }) === null);
t('invite bad group rejected', p({ k: 'invite', v: false, m: [pid('a'), pid('b')], g: 'zz', at: 1 }) === null);
t('invite needs time', p({ k: 'invite', v: false, m: [pid('a'), pid('b')] }) === null);
// call id
t('bad call id rejected', parsePayload({ t: 'call', c: 'nothex', k: 'ring' }) === null);
t('short call id rejected', parsePayload({ t: 'call', c: 'abcd', k: 'ring' }) === null);
// simple kinds
for (const k of ['ring', 'decline', 'busy', 'leave', 'cancel']) t(`${k} parses`, p({ k })?.k === k);
t('join parses', p({ k: 'join' })?.k === 'join');
t('unknown kind rejected', p({ k: 'explode' }) === null);
// sdp
t('offer parses', p({ k: 'offer', sdp: 'v=0\r\n' })?.sdp === 'v=0\r\n');
t('answer parses', p({ k: 'answer', sdp: 'v=0' })?.k === 'answer');
t('empty sdp rejected', p({ k: 'offer', sdp: '' }) === null);
t('huge sdp rejected', p({ k: 'offer', sdp: 'x'.repeat(30_000) }) === null);
// ice
const cand = { candidate: 'candidate:1 1 udp 2122260223 192.168.1.2 54321 typ host', sdpMid: '0', sdpMLineIndex: 0 };
t('ice parses', (p({ k: 'ice', ice: [cand] })?.ice as unknown[])?.length === 1);
t('ice extra fields stripped', JSON.stringify((p({ k: 'ice', ice: [{ ...cand, evil: 1 }] })?.ice as unknown[])[0]) === JSON.stringify(cand));
t('ice missing mid → null', (p({ k: 'ice', ice: [{ candidate: 'c' }] })?.ice as { sdpMid: unknown }[])[0].sdpMid === null);
t('ice empty rejected', p({ k: 'ice', ice: [] }) === null);
t('ice too many rejected', p({ k: 'ice', ice: Array.from({ length: 41 }, () => cand) }) === null);
t('ice bad line index rejected', p({ k: 'ice', ice: [{ ...cand, sdpMLineIndex: -1 }] }) === null);
t('ice non-string rejected', p({ k: 'ice', ice: [{ candidate: 5 }] }) === null);
// media + missed
t('media parses', p({ k: 'media', a: false, v: true })?.a === false);
t('media needs booleans', p({ k: 'media', a: 1, v: true }) === null);
t('missed parses', p({ k: 'missed', v: true, at: 1700000000000 })?.k === 'missed');
t('missed group parses', p({ k: 'missed', v: false, at: 1, g: gid })?.g === gid);
t('missed needs time', p({ k: 'missed', v: true }) === null);

// changelog / update pop-up
t('compare equal', compareVersions('1.6.0', '1.6.0') === 0);
t('compare minor', compareVersions('1.5.2', '1.6.0') === -1);
t('compare numeric (1.10 > 1.9)', compareVersions('1.10.0', '1.9.9') === 1);
t('changelog newest first', CHANGELOG.every((r, i) => i === 0 || compareVersions(CHANGELOG[i - 1].version, r.version) > 0));
t('changelog newest is 1.7.1, 1.7.0 (8 items) + 1.6.0 kept', CHANGELOG[0].version === '1.7.1' && CHANGELOG[0].items.length === 2 && CHANGELOG.find((r) => r.version === '1.7.0')?.items.length === 8 && CHANGELOG.some((r) => r.version === '1.6.0'));
t('update 1.6.0 → 1.7.1 shows both 1.7 notes', notesFor('1.7.1', '1.6.0').map((r) => r.version).join() === '1.7.1,1.7.0');
t('first run: only current notes', notesFor('1.6.0', '').map((r) => r.version).join() === '1.6.0');
t('update from 1.5.1: 1.6.0 + 1.5.2', notesFor('1.6.0', '1.5.1').map((r) => r.version).join() === '1.6.0,1.5.2');
t('already accepted: nothing', notesFor('1.6.0', '1.6.0').length === 0);
t('max 3 releases', notesFor('1.6.0', '1.0.0').length === 3);

// ICE config
t('STUN servers present', STUN_SERVERS.length > 0 && JSON.stringify(STUN_SERVERS).includes('stun:stun.l.google.com:19302'));
t('no TURN without env', ICE_SERVERS.length === STUN_SERVERS.length);

console.log(`${ok} passed, ${fail} failed`); if (fail) process.exit(1);
