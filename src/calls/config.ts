/**
 * ICE servers for calls. Free public STUN finds a direct path for most networks; calls between two
 * strict (symmetric) NATs need a TURN relay. To add one later, set these in `.env` (EXPO_PUBLIC_* are
 * baked into the app at build time) — no code change needed:
 *   EXPO_PUBLIC_TURN_URL=turn:turn.example.com:3478,turns:turn.example.com:5349
 *   EXPO_PUBLIC_TURN_USERNAME=...
 *   EXPO_PUBLIC_TURN_CREDENTIAL=...
 */
export type IceServer = { urls: string | string[]; username?: string; credential?: string };

export const STUN_SERVERS: IceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'] },
];

function turnFromEnv(): IceServer[] {
  const url = process.env.EXPO_PUBLIC_TURN_URL;
  if (!url) return [];
  const urls = url
    .split(',')
    .map((u: string) => u.trim())
    .filter((u: string) => /^turns?:/.test(u));
  if (urls.length === 0) return [];
  return [{ urls, username: process.env.EXPO_PUBLIC_TURN_USERNAME ?? '', credential: process.env.EXPO_PUBLIC_TURN_CREDENTIAL ?? '' }];
}

/** TURN slot: empty unless configured (see above) */
export const TURN_SERVERS: IceServer[] = turnFromEnv();

export const ICE_SERVERS: IceServer[] = [...STUN_SERVERS, ...TURN_SERVERS];

/** how long an outgoing call rings before "No answer" */
export const RING_TIMEOUT_MS = 45_000;
/** callee side: give up a little later than the caller (covers a lost "cancel") */
export const INCOMING_TIMEOUT_MS = 55_000;
/** an invite older than this (call start time) never rings — ring window + clock-skew margin */
export const INVITE_MAX_AGE_MS = RING_TIMEOUT_MS + 30_000;
/** invites are re-sent (ephemeral) until the callee's phone says it is ringing */
export const INVITE_RESEND_MS = 2_500;
/** from "joined" to media flowing; after this the peer is dropped */
export const CONNECT_TIMEOUT_MS = 30_000;
/** connection lost mid-call: how long to wait for it to come back */
export const RECONNECT_GRACE_MS = 15_000;
