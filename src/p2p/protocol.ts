/** Decrypted payloads carried inside v1 envelopes. */
/** `email` is the sender's signed-in address (shown on their contact card); `phone` is legacy (≤ v1.0.0 builds). */
export type Profile = { name: string; phone?: string; email?: string };

/** Group member as announced by the group admin. */
export type GroupMember = { id: string; name: string };

/** Hard cap on group size (user decision 2026-11-26: "≤50"), including the admin. */
export const MAX_GROUP_MEMBERS = 50;
export const MAX_TEXT = 8000;
/** quoted snippet carried with a reply (the full original stays on both devices) */
export const MAX_QUOTE = 200;
/** Reply quote (optional `r` on msg / gmsg — older builds ignore it and show the plain text). */
export type Reply = { id: string; text: string; name: string };
const MAX_NAME = 64;

/** Calls: everyone in one call, including the caller (mesh — every phone connects to every other). */
export const MAX_CALL_PEOPLE = 4;
const MAX_SDP = 24_000;
const MAX_ICE_BATCH = 40;
/** ICE candidate as carried in signals (same fields as RTCIceCandidateInit) */
export type IceCand = { candidate: string; sdpMid?: string | null; sdpMLineIndex?: number | null };
/**
 * Call signalling (inside the same sealed envelopes as messages, so it is end-to-end encrypted and
 * authenticated — the SDP fingerprints that key the DTLS-SRTP media can't be swapped by a relay).
 *   invite  caller → each invitee (ephemeral, re-sent until "ring"): `m` = everyone invited incl. caller
 *   ring    invitee is ringing · join: I accepted (to all) · decline / busy: not taking it
 *   offer / answer / ice: WebRTC negotiation for one pair
 *   media   my microphone / camera switched on or off (a = audio, v = video)
 *   leave   I hung up · cancel: caller stopped ringing you
 *   missed  STORED (relays keep it) so an offline invitee sees the missed call later
 */
export type CallSignal =
  | { t: 'call'; c: string; k: 'invite'; v: boolean; m: string[]; g?: string; at: number }
  | { t: 'call'; c: string; k: 'ring' | 'decline' | 'busy' | 'leave' | 'cancel' }
  | { t: 'call'; c: string; k: 'join'; re?: boolean }
  | { t: 'call'; c: string; k: 'offer' | 'answer'; sdp: string }
  | { t: 'call'; c: string; k: 'ice'; ice: IceCand[] }
  | { t: 'call'; c: string; k: 'media'; a: boolean; v: boolean }
  | { t: 'call'; c: string; k: 'missed'; v: boolean; at: number; g?: string };

export type Payload =
  | { t: 'msg'; id: string; ts: number; text: string; p: Profile; r?: Reply }
  | { t: 'rcpt'; ids: string[]; s: 'delivered' | 'read' }
  | { t: 'hello'; p: Profile }
  /** typing in a 1:1 chat, or in group `g` */
  /** `at`: sender clock (ms) — orders on/off signals that relays may deliver out of order (optional, v1-compatible) */
  | { t: 'typing'; on: boolean; g?: string; at?: number }
  /** presence heartbeat. `on: false` = going offline now; `ask` = please answer with your own ping (both optional, v1-compatible) */
  | { t: 'ping'; on?: boolean; ask?: boolean }
  /**
   * Group state, sent by the admin to every member (and to removed members, who then see
   * they are no longer listed). `v` only increases; stale versions are ignored.
   */
  | { t: 'group'; g: string; name: string; admin: string; members: GroupMember[]; v: number }
  /** group message — fanned out by the sender as one sealed envelope per member */
  | { t: 'gmsg'; g: string; id: string; ts: number; text: string; p: Profile; r?: Reply }
  /** per-member receipt for group messages */
  | { t: 'grcpt'; g: string; ids: string[]; s: 'delivered' | 'read' }
  /** member left the group */
  | { t: 'gleave'; g: string }
  | CallSignal;

const isStr = (v: unknown): v is string => typeof v === 'string';
const optStr = (v: unknown, max: number) => v === undefined || (isStr(v) && v.length <= max);
const isHex = (v: unknown, len: number): v is string => isStr(v) && v.length === len && /^[0-9a-f]+$/.test(v);
const isProfile = (v: unknown): v is Profile =>
  typeof v === 'object' && v !== null && isStr((v as Profile).name) && optStr((v as Profile).phone, 32) && optStr((v as Profile).email, 254);
const cleanProfile = (p: Profile): Profile => ({ name: p.name.slice(0, MAX_NAME), phone: p.phone, email: p.email });
/** group ids are 16 random bytes (32 hex); peer ids are Ed25519 keys (64 hex) */
export const isGroupId = (v: unknown): v is string => isHex(v, 32);
export const isPeerId = (v: unknown): v is string => isHex(v, 64);
const isStatus = (v: unknown): v is 'delivered' | 'read' => v === 'delivered' || v === 'read';
const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => isStr(x) && x.length <= 64);
const isMember = (v: unknown): v is GroupMember =>
  typeof v === 'object' && v !== null && isPeerId((v as GroupMember).id) && isStr((v as GroupMember).name);

const isReply = (v: unknown): v is Reply =>
  typeof v === 'object' && v !== null && isStr((v as Reply).id) && (v as Reply).id.length <= 64 && isStr((v as Reply).text) && isStr((v as Reply).name);
/** optional reply: a malformed quote is dropped, the message itself is kept */
const reply = (v: unknown) => (isReply(v) ? { r: { id: v.id, text: v.text.slice(0, MAX_QUOTE), name: v.name.slice(0, MAX_NAME) } } : {});

/** Strict runtime validation — anything malformed is dropped. */
export function parsePayload(v: unknown): Payload | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  switch (o.t) {
    case 'msg':
      return isStr(o.id) && o.id.length <= 64 && typeof o.ts === 'number' && isStr(o.text) && o.text.length <= MAX_TEXT && isProfile(o.p)
        ? { t: 'msg', id: o.id, ts: o.ts, text: o.text, p: cleanProfile(o.p), ...reply(o.r) }
        : null;
    case 'rcpt':
      return isIds(o.ids) && isStatus(o.s) ? { t: 'rcpt', ids: o.ids.slice(0, 500), s: o.s } : null;
    case 'hello':
      return isProfile(o.p) ? { t: 'hello', p: cleanProfile(o.p) } : null;
    case 'typing':
      if (typeof o.on !== 'boolean') return null;
      {
        const at = typeof o.at === 'number' && Number.isFinite(o.at) ? { at: o.at } : {};
        if (o.g === undefined) return { t: 'typing', on: o.on, ...at };
        return isGroupId(o.g) ? { t: 'typing', on: o.on, g: o.g, ...at } : null;
      }
    case 'ping':
      return { t: 'ping', ...(typeof o.on === 'boolean' ? { on: o.on } : {}), ...(o.ask === true ? { ask: true } : {}) };
    case 'group': {
      if (!isGroupId(o.g) || !isStr(o.name) || !o.name.trim() || !isPeerId(o.admin) || typeof o.v !== 'number' || !Array.isArray(o.members)) return null;
      if (o.members.length > MAX_GROUP_MEMBERS || !o.members.every(isMember)) return null;
      const members = (o.members as GroupMember[]).map((m) => ({ id: m.id, name: m.name.slice(0, MAX_NAME) }));
      if (new Set(members.map((m) => m.id)).size !== members.length || !members.some((m) => m.id === o.admin)) return null;
      return { t: 'group', g: o.g, name: o.name.slice(0, MAX_NAME), admin: o.admin, members, v: o.v };
    }
    case 'gmsg':
      return isGroupId(o.g) && isStr(o.id) && o.id.length <= 64 && typeof o.ts === 'number' && isStr(o.text) && o.text.length <= MAX_TEXT && isProfile(o.p)
        ? { t: 'gmsg', g: o.g, id: o.id, ts: o.ts, text: o.text, p: cleanProfile(o.p), ...reply(o.r) }
        : null;
    case 'grcpt':
      return isGroupId(o.g) && isIds(o.ids) && isStatus(o.s) ? { t: 'grcpt', g: o.g, ids: o.ids.slice(0, 500), s: o.s } : null;
    case 'gleave':
      return isGroupId(o.g) ? { t: 'gleave', g: o.g } : null;
    case 'call':
      return parseCall(o);
    default:
      return null;
  }
}

const isIce = (v: unknown): v is IceCand =>
  typeof v === 'object' &&
  v !== null &&
  isStr((v as IceCand).candidate) &&
  (v as IceCand).candidate.length <= 1000 &&
  ((v as IceCand).sdpMid === undefined || (v as IceCand).sdpMid === null || ((isStr((v as IceCand).sdpMid) && ((v as IceCand).sdpMid as string).length <= 32))) &&
  ((v as IceCand).sdpMLineIndex === undefined || (v as IceCand).sdpMLineIndex === null || (Number.isInteger((v as IceCand).sdpMLineIndex) && ((v as IceCand).sdpMLineIndex as number) >= 0 && ((v as IceCand).sdpMLineIndex as number) < 16));
const cleanIce = (c: IceCand): IceCand => ({ candidate: c.candidate, sdpMid: c.sdpMid ?? null, sdpMLineIndex: c.sdpMLineIndex ?? null });
const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

function parseCall(o: Record<string, unknown>): CallSignal | null {
  if (!isHex(o.c, 32)) return null;
  const c = o.c;
  switch (o.k) {
    case 'invite': {
      if (typeof o.v !== 'boolean' || !isTime(o.at) || !Array.isArray(o.m)) return null;
      const m = o.m as unknown[];
      if (m.length < 2 || m.length > MAX_CALL_PEOPLE || !m.every(isPeerId) || new Set(m).size !== m.length) return null;
      if (o.g !== undefined && !isGroupId(o.g)) return null;
      return { t: 'call', c, k: 'invite', v: o.v, m: m as string[], at: o.at, ...(o.g !== undefined ? { g: o.g as string } : {}) };
    }
    case 'ring':
    case 'decline':
    case 'busy':
    case 'leave':
    case 'cancel':
      return { t: 'call', c, k: o.k };
    case 'join':
      return { t: 'call', c, k: 'join', ...(o.re === true ? { re: true } : {}) };
    case 'offer':
    case 'answer':
      return isStr(o.sdp) && o.sdp.length > 0 && o.sdp.length <= MAX_SDP ? { t: 'call', c, k: o.k, sdp: o.sdp } : null;
    case 'ice':
      return Array.isArray(o.ice) && o.ice.length > 0 && o.ice.length <= MAX_ICE_BATCH && o.ice.every(isIce)
        ? { t: 'call', c, k: 'ice', ice: (o.ice as IceCand[]).map(cleanIce) }
        : null;
    case 'media':
      return typeof o.a === 'boolean' && typeof o.v === 'boolean' ? { t: 'call', c, k: 'media', a: o.a, v: o.v } : null;
    case 'missed':
      if (typeof o.v !== 'boolean' || !isTime(o.at) || (o.g !== undefined && !isGroupId(o.g))) return null;
      return { t: 'call', c, k: 'missed', v: o.v, at: o.at, ...(o.g !== undefined ? { g: o.g as string } : {}) };
    default:
      return null;
  }
}
