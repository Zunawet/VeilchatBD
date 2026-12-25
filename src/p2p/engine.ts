/**
 * Protocol engine: relays ⇄ crypto ⇄ zustand store.
 * Delivery path today = encrypted relay delivery (stored Nostr events double as the offline queue).
 * The WebRTC data-channel fast path plugs in at `deliver()` (next milestone).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { bytesToHex, randomBytes } from '@noble/hashes/utils.js';
import type { NostrEvent } from 'nostr-tools/pure';
import type { SubCloser } from 'nostr-tools/pool';

import { slotKey } from '@/accounts/slots';
import { keysFromSecretHex, open, seal, type Keys } from '@/p2p/crypto';
import { MAX_GROUP_MEMBERS, MAX_QUOTE, parsePayload, type CallSignal, type GroupMember, type Payload, type Profile, type Reply } from '@/p2p/protocol';
import { connectedRelayCount, publish, subscribeInbox, shutdown, wrap } from '@/p2p/transport';
import { useChats, type ChatPreview } from '@/store/chats';
import { useSettings } from '@/store/settings';

const CURSOR_KEY = 'echat.p2p.cursor';
/** per account (see accounts/slots.ts) */
export const ENGINE_CURSOR_KEY = CURSOR_KEY;
const OUTBOX_KEY = 'echat.p2p.outbox';
/** cleared when a backup is restored, so the inbox is re-read from the identity's creation time */
export const ENGINE_STORAGE_KEYS = [CURSOR_KEY, OUTBOX_KEY];
const ENGINE_WAIT_MS = 8000;
const ENGINE_POLL_MS = 100;
/** re-read this much history on start to absorb relay clock skew (dedupe makes it safe) */
const CURSOR_OVERLAP_S = 120;
/** pull-to-refresh spinner: at least this long (feels deliberate), at most this long waiting for a relay */
const REFRESH_MIN_MS = 600;
const REFRESH_MAX_MS = 4000;
const RETRY_MS = 10_000;
const FAIL_AFTER_ATTEMPTS = 3;
const TYPING_TIMEOUT_MS = 6_000;
const TYPING_RESEND_MS = 4_000;
/** presence: heartbeat while the app is open; a contact is "online" until this long after their last one */
const PING_MS = 40_000;
export const ONLINE_WINDOW_MS = 95_000;
const SWEEP_MS = 10_000;
/** answer "are you there?" pings at most this often per contact */
const ANSWER_EVERY_MS = 15_000;

type Pending = { ev: NostrEvent; chatId: string; msgIds: string[]; attempts: number };

let me: { keys: Keys; peerId: string; profile: Profile } | null = null;
let sub: SubCloser | null = null;
let cursor = 0;
let outbox: Pending[] = [];
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let pingTimer: ReturnType<typeof setInterval> | null = null;
let sweepTimer: ReturnType<typeof setInterval> | null = null;
const lastAnswered = new Map<string, number>();
const lastPresenceAt = new Map<string, number>();
let foreground = true;
/** `${chatId}|${sender}` → newest message time / newest applied typing signal (ms, sender clock) */
const lastMsgAt = new Map<string, number>();
const lastTypingAt = new Map<string, number>();
const seenEvents = new Set<string>();
const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();
const lastTypingSent = new Map<string, number>();
const statusListeners = new Set<(s: EngineStatus) => void>();
/** group messages received before the group state (replayed once it arrives) */
const earlyGroupMsgs = new Map<string, { from: string; p: Payload }[]>();
const MAX_EARLY = 200;

export type EngineStatus = { running: boolean; pending: number };
const emit = () => statusListeners.forEach((l) => l({ running: me !== null, pending: outbox.length }));
export function onEngineStatus(l: (s: EngineStatus) => void) {
  statusListeners.add(l);
  l({ running: me !== null, pending: outbox.length });
  return () => {
    statusListeners.delete(l);
  };
}

const newId = () => bytesToHex(randomBytes(16));
const store = () => useChats.getState();

async function persistOutbox() {
  if (!me) return; // stopped (account switch): never write this outbox into the next account
  await AsyncStorage.setItem(slotKey(OUTBOX_KEY), JSON.stringify(outbox));
  emit();
}

function scheduleRetry() {
  if (retryTimer || outbox.length === 0) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    flush();
  }, RETRY_MS);
}

const inFlight = new Set<Pending>();

/** Publish every queued envelope independently (no head-of-line blocking behind a slow relay). */
function flush() {
  if (!me) return;
  for (const item of outbox) {
    if (inFlight.has(item)) continue;
    inFlight.add(item);
    void publish(item.ev).then(async (accepted) => {
      inFlight.delete(item);
      if (accepted) {
        outbox = outbox.filter((p) => p !== item);
        if (item.msgIds.length) store().setStatus(item.chatId, item.msgIds, 'sent');
      } else {
        item.attempts += 1;
        if (item.attempts >= FAIL_AFTER_ATTEMPTS && item.msgIds.length) store().setStatus(item.chatId, item.msgIds, 'failed');
      }
      await persistOutbox();
      scheduleRetry();
    });
  }
}

/** Seal + queue a stored envelope (survives restarts until ≥1 relay accepts it). */
async function deliver(peerId: string, payload: Payload, msgIds: string[] = [], chatId: string = peerId) {
  if (!me) throw new Error('p2p engine not started');
  const ev = wrap(peerId, seal(me.keys, peerId, payload), false);
  outbox.push({ ev, chatId, msgIds, attempts: 0 });
  await persistOutbox();
  flush();
}

/** Fire-and-forget ephemeral envelope (typing, presence). */
function signal(peerId: string, payload: Payload) {
  if (!me) return;
  void publish(wrap(peerId, seal(me.keys, peerId, payload), true));
}

/** `at`: the envelope's created_at (s, sender clock) — used to drop out-of-order typing signals */
function handle(from: string, p: Payload, at?: number) {
  // Block (User Information): drop everything from a blocked contact
  if (store().chats.some((c) => c.id === from && c.blocked)) return;
  const s = store();
  const now = Date.now();
  switch (p.t) {
    case 'msg': {
      s.upsertContact({ peerId: from, name: p.p.name, phone: p.p.phone, email: p.p.email });
      lastMsgAt.set(`${from}|${from}`, Math.max(lastMsgAt.get(`${from}|${from}`) ?? 0, p.ts));
      const fresh = s.receive({ id: p.id, chatId: from, from, kind: 'text', text: p.text, ts: p.ts, status: 'delivered', ...(p.r ? { replyTo: p.r } : {}) });
      if (fresh) void deliver(from, { t: 'rcpt', ids: [p.id], s: 'delivered' });
      if (foreground && store().activeChat === from) markChatRead(from);
      break;
    }
    case 'rcpt':
      s.setStatus(from, p.ids, p.s);
      break;
    case 'hello':
      s.upsertContact({ peerId: from, name: p.p.name, phone: p.p.phone, email: p.p.email });
      break;
    case 'typing': {
      // group typing only counts from current members
      const target = p.g ? (isMember(p.g, from) ? p.g : null) : s.chats.some((c) => c.id === from) ? from : null;
      if (!target) break;
      // relays don't keep order: drop signals older than one we already applied, and a "typing"
      // sent before a message we already have (it must not revive the dots)
      const key = `${target}|${from}`;
      const sentMs = p.at ?? (at !== undefined ? at * 1000 : undefined);
      if (sentMs !== undefined) {
        if (sentMs < (lastTypingAt.get(key) ?? 0)) break;
        lastTypingAt.set(key, sentMs);
        if (p.on && sentMs <= (lastMsgAt.get(key) ?? 0)) break;
      }
      s.setTyping(target, p.on);
      const prev = typingTimers.get(target);
      if (prev) clearTimeout(prev);
      if (p.on) typingTimers.set(target, setTimeout(() => store().setTyping(target, false), TYPING_TIMEOUT_MS));
      break;
    }
    case 'ping':
      if (p.ask && foreground && showOnline() && s.chats.some((c) => c.id === from && c.kind !== 'group')) {
        const last = lastAnswered.get(from) ?? 0;
        if (now - last > ANSWER_EVERY_MS) {
          lastAnswered.set(from, now);
          signal(from, { t: 'ping' });
        }
      }
      break;
    case 'group':
      onGroupState(from, p);
      break;
    case 'gmsg': {
      if (!group(p.g)) {
        // relays don't preserve order: hold messages that arrive before their group's invite
        const list = earlyGroupMsgs.get(p.g) ?? [];
        if (list.length < MAX_EARLY) earlyGroupMsgs.set(p.g, [...list, { from, p }]);
        break;
      }
      if (!isMember(p.g, from)) break;
      lastMsgAt.set(`${p.g}|${from}`, Math.max(lastMsgAt.get(`${p.g}|${from}`) ?? 0, p.ts));
      const fresh = s.receive({ id: p.id, chatId: p.g, from, kind: 'text', text: p.text, ts: p.ts, status: 'delivered', senderName: p.p.name, ...(p.r ? { replyTo: p.r } : {}) });
      if (fresh) void deliver(from, { t: 'grcpt', g: p.g, ids: [p.id], s: 'delivered' }, [], p.g);
      if (foreground && store().activeChat === p.g) markChatRead(p.g);
      break;
    }
    case 'grcpt': {
      const g = group(p.g);
      if (!g || !g.members?.includes(from) || !me) break;
      s.setMemberReceipt(p.g, p.ids, from, p.s, (g.members ?? []).filter((m) => m !== me?.peerId));
      break;
    }
    case 'call':
      // handled by src/calls/manager (registered at start-up; no import cycle)
      callHandler?.(from, p, at);
      break;
    case 'gleave': {
      const g = group(p.g);
      if (!g || !g.members?.includes(from)) break;
      const members = g.members.filter((m) => m !== from);
      // admin left → the remaining member with the lowest id takes over (deterministic on every device)
      const admin = g.admin === from ? [...members].sort()[0] ?? from : (g.admin ?? from);
      s.upsertGroup({ id: g.id, name: g.name, admin, members, memberNames: g.memberNames ?? {}, version: g.version ?? 0, left: g.left });
      break;
    }
  }
  // presence: anything sent recently (sender clock, capped at now) means the contact is online;
  // replayed history only advances "last seen"
  if (store().chats.some((c) => c.id === from && c.kind !== 'group')) {
    // ping / typing only travel as ephemeral events (relays never store them), so they are live
    // by definition — use our clock and ignore the sender's (it may be skewed)
    const live = p.t === 'ping' || p.t === 'typing';
    const sentMs = live ? now : Math.min(now, at !== undefined ? at * 1000 : now);
    // relays don't keep order: an older heartbeat must not undo a newer "offline"
    if (!live && sentMs < (lastPresenceAt.get(from) ?? 0)) return;
    lastPresenceAt.set(from, sentMs);
    if (p.t === 'ping' && p.on === false) store().setPresence(from, 'offline', sentMs);
    else if (now - sentMs < ONLINE_WINDOW_MS) store().setPresence(from, 'online', sentMs);
    else store().touch(from, sentMs);
  }
}

const showOnline = () => useSettings.getState().showOnline;

/* ------------------------------------------------------------------ groups */

const group = (gid: string): ChatPreview | undefined => store().chats.find((c) => c.id === gid && c.kind === 'group');
const isMember = (gid: string, peer: string) => !!group(gid)?.members?.includes(peer);
const others = (g: ChatPreview) => (g.members ?? []).filter((m) => m !== me?.peerId);

function onGroupState(from: string, p: Extract<Payload, { t: 'group' }>) {
  if (!me) return;
  const s = store();
  const existing = group(p.g);
  // only the current admin may change a known group; a new group must come from its own admin
  if (existing ? existing.admin !== from : p.admin !== from) return;
  if (existing && (existing.version ?? 0) >= p.v) return;
  const inGroup = p.members.some((m) => m.id === me?.peerId);
  if (!existing && !inGroup) return;
  const memberNames = Object.fromEntries(p.members.map((m) => [m.id, m.name]));
  s.upsertGroup({ id: p.g, name: p.name, admin: p.admin, members: p.members.map((m) => m.id), memberNames, version: p.v, left: !inGroup });
  const early = earlyGroupMsgs.get(p.g);
  earlyGroupMsgs.delete(p.g);
  for (const e of early ?? []) handle(e.from, e.p);
}

/** Admin: announce the current state (name + members) to everyone in `notify`. */
async function announce(g: ChatPreview, notify: string[]) {
  if (!me) return;
  const members: GroupMember[] = (g.members ?? []).map((id) => ({ id, name: id === me?.peerId ? me.profile.name : (g.memberNames?.[id] ?? nameOf(id)) }));
  const payload: Payload = { t: 'group', g: g.id, name: g.name, admin: g.admin ?? me.peerId, members, v: g.version ?? 1 };
  await Promise.all(notify.filter((id) => id !== me?.peerId).map((id) => deliver(id, payload, [], g.id)));
}

const nameOf = (peerId: string) => store().chats.find((c) => c.id === peerId)?.name ?? `${peerId.slice(0, 8)}…${peerId.slice(-4)}`;

function onEvent(ev: NostrEvent) {
  if (!me || seenEvents.has(ev.id)) return;
  seenEvents.add(ev.id);
  if (ev.created_at > cursor) {
    cursor = ev.created_at;
    void AsyncStorage.setItem(slotKey(CURSOR_KEY), String(cursor));
  }
  const opened = open(me.keys, ev.content);
  if (!opened || opened.from === me.peerId) return;
  const payload = parsePayload(opened.payload);
  if (payload) handle(opened.from, payload, ev.created_at);
}

/* ------------------------------------------------------------------ calls API */

type CallHandler = (from: string, p: CallSignal, at?: number) => void;
let callHandler: CallHandler | null = null;
/** The call manager registers itself here to receive decrypted call signals. */
export function setCallHandler(h: CallHandler | null) {
  callHandler = h;
}
/** Send a call signal: ephemeral (live only — relays forward but never store), or stored (e.g. "missed"). */
export function sendCallSignal(peerId: string, payload: CallSignal, stored = false): boolean {
  if (!me) return false;
  if (stored) void deliver(peerId, payload);
  else signal(peerId, payload);
  return true;
}
export function myProfile(): Profile | null {
  return me?.profile ?? null;
}

/* ------------------------------------------------------------------ public API */

/** bumps on every start/stop: an older async start that resumes after a stop/switch gives up */
let gen = 0;

export async function startEngine(secretHex: string, profile: Profile, createdAt: number) {
  if (me) return;
  const mine = ++gen;
  const keys = keysFromSecretHex(secretHex);
  const peerId = bytesToHex(keys.edPublic);
  const saved = Number(await AsyncStorage.getItem(slotKey(CURSOR_KEY)));
  let box: Pending[] = [];
  try {
    box = JSON.parse((await AsyncStorage.getItem(slotKey(OUTBOX_KEY))) ?? '[]') as Pending[];
  } catch {
    box = [];
  }
  if (mine !== gen || me) return;
  me = { keys, peerId, profile };
  cursor = Number.isFinite(saved) && saved > 0 ? saved : Math.floor(createdAt / 1000);
  outbox = box;
  sub = subscribeInbox(me.peerId, cursor - CURSOR_OVERLAP_S, onEvent);
  pingTimer = setInterval(() => pingContacts(), PING_MS);
  sweepTimer = setInterval(() => store().expirePresence(Date.now() - ONLINE_WINDOW_MS), SWEEP_MS);
  pingContacts(true);
  emit();
  flush();
  resendUnsent();
}

/** own messages still "sending" that never reached the outbox (typed before the engine started, or app closed mid-send) */
function resendUnsent() {
  const queued = new Set(outbox.flatMap((p) => p.msgIds));
  for (const [chatId, list] of Object.entries(store().messages)) {
    for (const m of list) if (m.from === 'me' && m.status === 'sending' && !queued.has(m.id)) void resend(chatId, m.id);
  }
}

export function stopEngine() {
  gen += 1;
  sub?.close();
  sub = null;
  if (retryTimer) clearTimeout(retryTimer);
  if (pingTimer) clearInterval(pingTimer);
  if (sweepTimer) clearInterval(sweepTimer);
  retryTimer = null;
  pingTimer = null;
  sweepTimer = null;
  lastAnswered.clear();
  lastPresenceAt.clear();
  me = null;
  seenEvents.clear();
  // full reset: the next start may be a different account (Settings → Account → switch)
  cursor = 0;
  outbox = [];
  inFlight.clear();
  earlyGroupMsgs.clear();
  lastMsgAt.clear();
  lastTypingAt.clear();
  lastTypingSent.clear();
  typingTimers.forEach((t) => clearTimeout(t));
  typingTimers.clear();
  shutdown();
  emit();
}

export function setForeground(active: boolean) {
  foreground = active;
  if (!active) {
    // best effort: tell contacts we left (otherwise they see us offline when the heartbeat times out)
    pingContacts(false, false);
    return;
  }
  pingContacts(true);
  flush();
  const open = store().activeChat;
  if (open) markChatRead(open);
}

/**
 * Pull-to-refresh: re-open the inbox subscription from the saved cursor (relays that dropped us
 * replay what we missed), retry the outbox and ping contacts. Resolves once a relay is connected
 * (or after REFRESH_MAX_MS) so the spinner reflects real work.
 */
export async function refreshInbox(): Promise<void> {
  if (!me) return;
  sub?.close();
  sub = subscribeInbox(me.peerId, cursor - CURSOR_OVERLAP_S, onEvent);
  pingContacts();
  flush();
  resendUnsent();
  const started = Date.now();
  await new Promise((r) => setTimeout(r, REFRESH_MIN_MS));
  while (connectedRelayCount() === 0 && Date.now() - started < REFRESH_MAX_MS) await new Promise((r) => setTimeout(r, ENGINE_POLL_MS));
}

export function myPeerId(): string | null {
  return me?.peerId ?? null;
}

/** 'online' = engine running with at least one relay connected (UI connection indicator) */
export function connectionState(): 'connecting' | 'online' {
  return me && connectedRelayCount() > 0 ? 'online' : 'connecting';
}

/** resolves true once the engine runs (it starts right after sign-in / app start), false after `ms` */
export async function engineReady(ms = ENGINE_WAIT_MS): Promise<boolean> {
  for (let t = 0; !me && t < ms; t += ENGINE_POLL_MS) await new Promise((r) => setTimeout(r, ENGINE_POLL_MS));
  return me !== null;
}

export async function sendText(chatId: string, text: string, replyTo?: Reply) {
  const g = group(chatId);
  if (g?.left) return;
  const r = replyTo ? { id: replyTo.id, text: replyTo.text.slice(0, MAX_QUOTE), name: replyTo.name } : undefined;
  const msg = { id: newId(), chatId, from: 'me', kind: 'text' as const, text, ts: Date.now(), status: 'sending' as const, ...(r ? { replyTo: r } : {}) };
  store().addOutgoing(msg);
  // engine not running yet (still starting / offline start): the message stays "sending" and is
  // delivered by resendUnsent() as soon as startEngine runs — never dropped.
  if (!me) return;
  if (g) {
    const payload: Payload = { t: 'gmsg', g: chatId, id: msg.id, ts: msg.ts, text, p: me.profile, ...(r ? { r } : {}) };
    await Promise.all(others(g).map((peer) => deliver(peer, payload, [msg.id], chatId)));
    return;
  }
  await deliver(chatId, { t: 'msg', id: msg.id, ts: msg.ts, text, p: me.profile, ...(r ? { r } : {}) }, [msg.id]);
}

/** Retry a failed message (re-seals with a fresh envelope). */
export async function resend(chatId: string, msgId: string) {
  if (!me) return;
  const m = (store().messages[chatId] ?? []).find((x) => x.id === msgId);
  if (!m || m.from !== 'me' || !m.text) return;
  outbox = outbox.filter((p) => !p.msgIds.includes(msgId));
  store().setStatus(chatId, [msgId], 'sending');
  const g = group(chatId);
  if (g) {
    const payload: Payload = { t: 'gmsg', g: chatId, id: m.id, ts: m.ts, text: m.text, p: me.profile, ...(m.replyTo ? { r: m.replyTo } : {}) };
    await Promise.all(others(g).map((peer) => deliver(peer, payload, [m.id], chatId)));
    return;
  }
  await deliver(chatId, { t: 'msg', id: m.id, ts: m.ts, text: m.text, p: me.profile, ...(m.replyTo ? { r: m.replyTo } : {}) }, [m.id]);
}

/** Add a friend by peer id: creates the chat and introduces ourselves (they see our name). */
export async function addFriend(peerId: string, name?: string) {
  const chat = store().upsertContact({ peerId, name });
  // the hello is what makes us appear in the friend's chat list — wait for a starting engine
  if (!me) void engineReady().then((ok) => (ok && me ? deliver(peerId, { t: 'hello', p: me.profile }) : undefined));
  else await deliver(peerId, { t: 'hello', p: me.profile });
  return chat;
}

export function markChatRead(chatId: string) {
  const g = group(chatId);
  const before = store().messages[chatId] ?? [];
  const ids = store().markRead(chatId);
  if (!ids.length || !me) return;
  if (!g) {
    void deliver(chatId, { t: 'rcpt', ids, s: 'read' });
    return;
  }
  // group: one read receipt per sender, covering only that sender's messages
  const bySender = new Map<string, string[]>();
  for (const m of before) if (ids.includes(m.id)) bySender.set(m.from, [...(bySender.get(m.from) ?? []), m.id]);
  for (const [sender, list] of bySender) if (g.members?.includes(sender)) void deliver(sender, { t: 'grcpt', g: chatId, ids: list, s: 'read' }, [], chatId);
}

export function setTypingTo(chatId: string, on: boolean) {
  const now = Date.now();
  const last = lastTypingSent.get(chatId) ?? 0;
  if (on && now - last < TYPING_RESEND_MS) return;
  lastTypingSent.set(chatId, on ? now : 0);
  const g = group(chatId);
  if (g) {
    if (!g.left) for (const peer of others(g)) signal(peer, { t: 'typing', on, g: chatId, at: now });
    return;
  }
  signal(chatId, { t: 'typing', on, at: now });
}

/** heartbeat to every 1:1 contact. `ask`: they answer at once (fresh status right after opening the app) */
function pingContacts(ask = false, on = true) {
  if (!me || (on && !foreground) || !showOnline()) return;
  const payload: Payload = on ? (ask ? { t: 'ping', ask: true } : { t: 'ping' }) : { t: 'ping', on: false };
  for (const c of store().chats) if (!c.demo && c.kind !== 'group' && !c.blocked) signal(c.id, payload);
}

/** Privacy toggle: hiding sends one "offline" ping; showing again announces us. */
export function setShowOnline(v: boolean) {
  if (!v) {
    if (me) for (const c of store().chats) if (!c.demo && c.kind !== 'group' && !c.blocked) signal(c.id, { t: 'ping', on: false });
    useSettings.getState().set('showOnline', false);
    return;
  }
  useSettings.getState().set('showOnline', true);
  pingContacts(true);
}

/* ------------------------------------------------------------------ profile + groups API */

/** New display name: used in every later message and announced to all contacts now. */
export async function updateMyProfile(profile: Profile) {
  if (!(await engineReady())) return;
  if (!me) return;
  me.profile = profile;
  await Promise.all(store().chats.filter((c) => !c.demo && c.kind !== 'group').map((c) => deliver(c.id, { t: 'hello', p: profile })));
}

/** Creates a group (I am admin) and sends the state to every member. Returns the group id. */
export async function createGroup(name: string, memberIds: string[]): Promise<string | null> {
  if (!me) return null;
  const members = [me.peerId, ...memberIds.filter((m) => m !== me?.peerId)].slice(0, MAX_GROUP_MEMBERS);
  const memberNames = Object.fromEntries(members.map((id) => [id, id === me?.peerId ? me.profile.name : nameOf(id)]));
  const g = store().upsertGroup({ id: newId(), name: name.trim().slice(0, 64), admin: me.peerId, members, memberNames, version: 1 });
  await announce(g, members);
  return g.id;
}

/** Admin: rename and/or change members. Removed members get the new state too (so they know). */
export async function updateGroup(gid: string, patch: { name?: string; members?: string[] }) {
  await engineReady();
  const g = group(gid);
  if (!me || !g || g.admin !== me.peerId) return;
  const members = patch.members ? [me.peerId, ...patch.members.filter((m) => m !== me?.peerId)].slice(0, MAX_GROUP_MEMBERS) : (g.members ?? []);
  const memberNames = { ...g.memberNames };
  for (const id of members) if (!memberNames[id]) memberNames[id] = nameOf(id);
  const next = store().upsertGroup({ id: gid, name: (patch.name ?? g.name).trim().slice(0, 64), admin: me.peerId, members, memberNames, version: (g.version ?? 1) + 1 });
  await announce(next, [...new Set([...(g.members ?? []), ...members])]);
}

/** Leave: tell the others, keep the history read-only. */
export async function leaveGroup(gid: string) {
  await engineReady();
  const g = group(gid);
  if (!me || !g) return;
  await Promise.all(others(g).map((peer) => deliver(peer, { t: 'gleave', g: gid }, [], gid)));
  store().upsertGroup({ id: gid, name: g.name, admin: g.admin ?? me.peerId, members: others(g), memberNames: g.memberNames ?? {}, version: g.version ?? 1, left: true });
}
