/**
 * Voice / video calls over WebRTC.
 *
 * Signalling rides the P2P engine's sealed envelopes (end-to-end encrypted + authenticated), mostly as
 * ephemeral relay events; media flows directly phone-to-phone (DTLS-SRTP), found via STUN (TURN slot in
 * ./config). Group calls are a full mesh of up to MAX_CALL_PEOPLE phones: everyone who joins connects to
 * everyone else who has joined. Offer rule: when I'm in the call and someone announces "join", I send them
 * an offer; if both sides offered at once (glare) the lower peer id wins and the other side answers.
 *
 * Nothing here depends on React: the background service keeps this module alive (and ringing) with the
 * UI closed. UI reads `useCall` and calls the exported actions.
 */
import { bytesToHex, randomBytes } from '@noble/hashes/utils.js';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import { create } from 'zustand';

import { CONNECT_TIMEOUT_MS, ICE_SERVERS, INCOMING_TIMEOUT_MS, INVITE_MAX_AGE_MS, INVITE_RESEND_MS, RECONNECT_GRACE_MS, RING_TIMEOUT_MS } from '@/calls/config';
import { nativeCalls } from '@/calls/native';
import { mediaDevices, RTCIceCandidate, RTCPeerConnection, RTCSessionDescription, rtcSupported, type MediaStream } from '@/calls/rtc';
import { myPeerId, sendCallSignal, setCallHandler } from '@/p2p/engine';
import { MAX_CALL_PEOPLE, type CallSignal, type IceCand } from '@/p2p/protocol';
import { useChats } from '@/store/chats';
import { useSettings } from '@/store/settings';
import type { ChatPreview } from '@/store/chats';
import type { CallResult, Message } from '@/store/types';

/* ------------------------------------------------------------------ state */

export type PeerState = 'calling' | 'ringing' | 'joined' | 'connecting' | 'connected' | 'reconnecting' | 'left' | 'declined' | 'busy' | 'noanswer' | 'failed';
export type CallPeer = { id: string; name: string; state: PeerState; mic: boolean; cam: boolean; /** bumps when the remote stream changes */ rev: number };
export type CallPhase = 'outgoing' | 'incoming' | 'connecting' | 'active' | 'ended';
export type ActiveCall = {
  id: string;
  video: boolean;
  dir: 'in' | 'out';
  /** chat the call belongs to: the friend's peer id, or the group id */
  chatId: string;
  group?: string;
  title: string;
  callerId: string;
  phase: CallPhase;
  startedAt: number;
  connectedAt?: number;
  result?: CallResult;
  /** short line for the end screen ("Call ended", "Busy", …) */
  endText?: string;
  muted: boolean;
  speaker: boolean;
  camOn: boolean;
  front: boolean;
  /** bumps when the local stream changes */
  localRev: number;
  peers: Record<string, CallPeer>;
  /** display order (caller first) */
  order: string[];
  /** UI: call shrunk to a banner */
  minimized: boolean;
};

type CallStore = { call: ActiveCall | null; error: string | null };
export const useCall = create<CallStore>(() => ({ call: null, error: null }));

const get = () => useCall.getState().call;
const patch = (p: Partial<ActiveCall>) => {
  const c = get();
  if (c) useCall.setState({ call: { ...c, ...p } });
};
const patchPeer = (id: string, p: Partial<CallPeer>) => {
  const c = get();
  const peer = c?.peers[id];
  if (!c || !peer) return;
  useCall.setState({ call: { ...c, peers: { ...c.peers, [id]: { ...peer, ...p } } } });
};

/* ------------------------------------------------------------------ media + links (outside the store) */

type Link = {
  pc: RTCPeerConnection;
  /** remote candidates that arrived before the remote description */
  pendingIce: IceCand[];
  /** local candidates waiting for the next batch */
  outIce: IceCand[];
  iceTimer: ReturnType<typeof setTimeout> | null;
  makingOffer: boolean;
  remoteSet: boolean;
  restarted: boolean;
  lossTimer: ReturnType<typeof setTimeout> | null;
  connectTimer: ReturnType<typeof setTimeout> | null;
};

let localStream: MediaStream | null = null;
const remoteStreams = new Map<string, MediaStream>();
const links = new Map<string, Link>();
/** ICE that arrived before any link existed for that peer */
const earlyIce = new Map<string, IceCand[]>();
/** call ids already handled (dedupes re-sent invites and replayed "missed" records) */
const handled = new Map<string, 'declined' | 'done'>();
let inviteTimer: ReturnType<typeof setInterval> | null = null;
let ringTimer: ReturnType<typeof setTimeout> | null = null;
let clearTimer: ReturnType<typeof setTimeout> | null = null;
/** did this call start the background service (so it is stopped again afterwards)? */
let startedService = false;
/** we've accepted (or placed) the call — offers are welcome */
let joined = false;
/** "Answer" tapped before the invite reached this freshly started app */
let pendingAnswer: { id: string; at: number } | null = null;

export const getLocalStream = () => localStream;
export const getRemoteStream = (peerId: string) => remoteStreams.get(peerId) ?? null;

const callId = () => bytesToHex(randomBytes(16));
const chatsState = () => useChats.getState();
const LIVE: PeerState[] = ['calling', 'ringing', 'joined', 'connecting', 'connected', 'reconnecting'];

function nameOf(peerId: string, group?: ChatPreview): string {
  const direct = chatsState().chats.find((c) => c.id === peerId && c.kind !== 'group');
  return direct?.name || group?.memberNames?.[peerId] || 'Unknown';
}

type CallBody = CallSignal extends infer T ? (T extends unknown ? Omit<T, 't'> : never) : never;
function send(peerId: string, p: CallBody, stored = false) {
  sendCallSignal(peerId, { t: 'call', ...p } as CallSignal, stored);
}

/* ------------------------------------------------------------------ permissions + media */

async function permissions(video: boolean): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const want = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, ...(video ? [PermissionsAndroid.PERMISSIONS.CAMERA] : [])];
  try {
    const res = await PermissionsAndroid.requestMultiple(want);
    return want.every((p) => res[p] === PermissionsAndroid.RESULTS.GRANTED);
  } catch {
    return false;
  }
}

async function openMedia(video: boolean): Promise<MediaStream | null> {
  if (!rtcSupported || !mediaDevices) return null;
  try {
    const stream = await mediaDevices.getUserMedia({
      audio: true,
      video: video ? { facingMode: 'user', width: 640, height: 480, frameRate: 24 } : false,
    });
    return stream as MediaStream;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ peer connections */

function flushIce(peerId: string) {
  const l = links.get(peerId);
  const c = get();
  if (!l || !c) return;
  l.iceTimer = null;
  while (l.outIce.length) send(peerId, { c: c.id, k: 'ice', ice: l.outIce.splice(0, 40) });
}

function makeLink(peerId: string): Link {
  closeLink(peerId);
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS, bundlePolicy: 'max-bundle' });
  const link: Link = { pc, pendingIce: earlyIce.get(peerId) ?? [], outIce: [], iceTimer: null, makingOffer: false, remoteSet: false, restarted: false, lossTimer: null, connectTimer: null };
  earlyIce.delete(peerId);
  links.set(peerId, link);
  if (localStream) for (const t of localStream.getTracks()) pc.addTrack(t, localStream);

  type IceEvt = { candidate: { candidate: string; sdpMid?: string | null; sdpMLineIndex?: number | null } | null };
  type TrackEvt = { streams: MediaStream[] };
  const target = pc as unknown as { addEventListener: (t: string, l: (e: never) => void) => void };
  target.addEventListener('icecandidate', (e: IceEvt) => {
    if (!e.candidate?.candidate) return;
    link.outIce.push({ candidate: e.candidate.candidate, sdpMid: e.candidate.sdpMid ?? null, sdpMLineIndex: e.candidate.sdpMLineIndex ?? null });
    link.iceTimer ??= setTimeout(() => flushIce(peerId), 120);
  });
  target.addEventListener('track', (e: TrackEvt) => {
    const s = e.streams[0];
    if (!s) return;
    remoteStreams.set(peerId, s);
    patchPeer(peerId, { rev: (get()?.peers[peerId]?.rev ?? 0) + 1 });
  });
  target.addEventListener('connectionstatechange', () => onConnState(peerId, link));
  link.connectTimer = setTimeout(() => {
    if (links.get(peerId) === link && pc.connectionState !== 'connected') dropPeer(peerId, 'failed');
  }, CONNECT_TIMEOUT_MS);
  patchPeer(peerId, { state: 'connecting' });
  return link;
}

function closeLink(peerId: string) {
  const l = links.get(peerId);
  if (!l) return;
  links.delete(peerId);
  for (const t of [l.iceTimer, l.lossTimer, l.connectTimer]) if (t) clearTimeout(t);
  try {
    l.pc.close();
  } catch {
    // already closed
  }
  remoteStreams.delete(peerId);
}

function onConnState(peerId: string, link: Link) {
  if (links.get(peerId) !== link) return;
  const st = link.pc.connectionState;
  if (st === 'connected') {
    if (link.connectTimer) clearTimeout(link.connectTimer);
    if (link.lossTimer) clearTimeout(link.lossTimer);
    link.connectTimer = null;
    link.lossTimer = null;
    patchPeer(peerId, { state: 'connected' });
    const c = get();
    if (c && !c.connectedAt) {
      nativeCalls.stopRinging(); // ring-back tone
      patch({ connectedAt: Date.now(), phase: 'active' });
    } else if (c && c.phase !== 'active') patch({ phase: 'active' });
  } else if (st === 'disconnected' || st === 'failed') {
    if (get()?.peers[peerId]?.state === 'connected') patchPeer(peerId, { state: 'reconnecting' });
    // the offerer tries one ICE restart (network switch, e.g. Wi-Fi → mobile)
    const me = myPeerId();
    if (st === 'failed' && !link.restarted && me && me < peerId) {
      link.restarted = true;
      void offer(peerId, true);
    }
    link.lossTimer ??= setTimeout(() => {
      if (links.get(peerId) === link && link.pc.connectionState !== 'connected') dropPeer(peerId, 'failed');
    }, RECONNECT_GRACE_MS);
  }
}

async function offer(peerId: string, iceRestart = false) {
  const c = get();
  if (!c) return;
  const link = links.get(peerId) ?? makeLink(peerId);
  try {
    link.makingOffer = true;
    const desc = await link.pc.createOffer({ iceRestart } as never);
    await link.pc.setLocalDescription(desc);
    const sdp = link.pc.localDescription?.sdp;
    if (sdp && get()?.id === c.id) send(peerId, { c: c.id, k: 'offer', sdp });
  } catch {
    // connection closed meanwhile
  } finally {
    link.makingOffer = false;
  }
}

async function applyRemoteIce(link: Link) {
  const queued = link.pendingIce.splice(0);
  for (const cand of queued) {
    try {
      await link.pc.addIceCandidate(new RTCIceCandidate(cand as never));
    } catch {
      // stale candidate
    }
  }
}

async function onOffer(peerId: string, sdp: string) {
  const c = get();
  const me = myPeerId();
  if (!c || !me || !joined) return;
  let link = links.get(peerId);
  const glare = !!link && (link.makingOffer || link.pc.signalingState !== 'stable');
  // glare: the lower id keeps its own offer, the other side drops its offer and answers
  if (glare && me < peerId) return;
  if (!link || glare || link.pc.signalingState === 'closed') link = makeLink(peerId);
  try {
    await link.pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp }));
    link.remoteSet = true;
    await applyRemoteIce(link);
    const answer = await link.pc.createAnswer();
    await link.pc.setLocalDescription(answer);
    const out = link.pc.localDescription?.sdp;
    if (out && get()?.id === c.id) send(peerId, { c: c.id, k: 'answer', sdp: out });
  } catch {
    dropPeer(peerId, 'failed');
  }
}

async function onAnswer(peerId: string, sdp: string) {
  const link = links.get(peerId);
  if (!link || link.pc.signalingState !== 'have-local-offer') return;
  try {
    await link.pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp }));
    link.remoteSet = true;
    await applyRemoteIce(link);
  } catch {
    dropPeer(peerId, 'failed');
  }
}

function onIce(peerId: string, ice: IceCand[]) {
  const link = links.get(peerId);
  if (!link) {
    earlyIce.set(peerId, [...(earlyIce.get(peerId) ?? []), ...ice].slice(-80));
    return;
  }
  link.pendingIce.push(...ice);
  if (link.remoteSet) void applyRemoteIce(link);
}

function dropPeer(peerId: string, state: PeerState) {
  closeLink(peerId);
  patchPeer(peerId, { state });
  checkDone();
}

/* ------------------------------------------------------------------ call lifecycle */

function resultFromPeers(c: ActiveCall): CallResult {
  if (c.connectedAt) return 'ended';
  const states = Object.values(c.peers).map((p) => p.state);
  if (c.dir === 'in') return joined ? 'failed' : 'missed';
  if (states.every((s) => s === 'busy')) return 'busy';
  if (states.some((s) => s === 'declined')) return 'declined';
  if (states.some((s) => s === 'noanswer')) return 'noanswer';
  if (states.some((s) => s === 'failed')) return 'failed';
  return 'cancelled';
}

/** ends the call when nobody is left to talk to */
function checkDone() {
  const c = get();
  if (!c || c.phase === 'ended') return;
  // only the caller waits for people who are still ringing; an invitee waits only for those in the call
  const waitFor: PeerState[] = c.dir === 'out' ? LIVE : ['joined', 'connecting', 'connected', 'reconnecting'];
  const live = Object.values(c.peers).filter((p) => waitFor.includes(p.state));
  if (c.dir === 'in' && !joined) {
    // still ringing here: the caller gave up (or everyone left)
    const caller = c.peers[c.callerId];
    if (!caller || !LIVE.includes(caller.state)) finish('missed');
    return;
  }
  if (live.length === 0) finish(resultFromPeers(c));
}

const END_TEXT: Record<CallResult, string> = {
  ended: 'Call ended',
  missed: 'Missed call',
  declined: 'Call declined',
  noanswer: 'No answer',
  busy: 'Line busy',
  cancelled: 'Call cancelled',
  failed: 'Call failed',
};

export function callLogText(video: boolean, dir: 'in' | 'out', result: CallResult): string {
  const kind = video ? 'video call' : 'voice call';
  if (result === 'missed') return `Missed ${kind}`;
  if (result === 'declined') return dir === 'in' ? `Declined ${kind}` : `${cap(kind)} declined`;
  if (result === 'cancelled') return `Cancelled ${kind}`;
  if (result === 'noanswer') return `${cap(kind)} · no answer`;
  if (result === 'busy') return `${cap(kind)} · busy`;
  if (result === 'failed') return `${cap(kind)} failed`;
  return `${dir === 'in' ? 'Incoming' : 'Outgoing'} ${kind}`;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function logCall(c: Pick<ActiveCall, 'id' | 'video' | 'dir' | 'chatId' | 'group' | 'callerId' | 'startedAt'>, result: CallResult, dur?: number) {
  const missed = c.dir === 'in' && result === 'missed';
  const msg: Message = {
    id: `call-${c.id}`,
    chatId: c.chatId,
    from: c.dir === 'out' ? 'me' : c.callerId,
    kind: 'call',
    text: callLogText(c.video, c.dir, result),
    ts: c.startedAt,
    status: missed ? 'delivered' : 'read',
    ...(c.group && c.dir === 'in' ? { senderName: nameOf(c.callerId, chatsState().chats.find((x) => x.id === c.group)) } : {}),
    call: { video: c.video, dir: c.dir, result, ...(dur ? { dur } : {}), ...(c.group ? { group: true } : {}) },
  };
  chatsState().logCall(msg, missed);
}

function clearTimers() {
  if (inviteTimer) clearInterval(inviteTimer);
  if (ringTimer) clearTimeout(ringTimer);
  inviteTimer = null;
  ringTimer = null;
}

function releaseMedia() {
  for (const id of [...links.keys()]) closeLink(id);
  earlyIce.clear();
  if (localStream) {
    for (const t of localStream.getTracks()) t.stop();
    try {
      (localStream as unknown as { release?: () => void }).release?.();
    } catch {
      // web streams have no release()
    }
  }
  localStream = null;
  remoteStreams.clear();
}

function finish(result: CallResult) {
  const c = get();
  if (!c || c.phase === 'ended') return;
  clearTimers();
  // say goodbye to whoever is still there
  for (const p of Object.values(c.peers)) {
    if (p.state === 'calling' || p.state === 'ringing') {
      if (c.dir === 'out') {
        send(p.id, { c: c.id, k: 'cancel' });
        // stored: an offline / unanswered callee still sees the missed call later
        send(p.id, { c: c.id, k: 'missed', v: c.video, at: c.startedAt, ...(c.group ? { g: c.group } : {}) }, true);
      }
    } else if (LIVE.includes(p.state) && joined) send(p.id, { c: c.id, k: 'leave' });
  }
  releaseMedia();
  joined = false;
  nativeCalls.stopRinging();
  nativeCalls.hideIncoming();
  nativeCalls.audioStop();
  nativeCalls.setCallWindow(false, false);
  nativeCalls.setInCall(false, false);
  if (startedService && !useSettings.getState().bgCalls) nativeCalls.stopListening();
  startedService = false;
  if (result === 'busy') nativeCalls.playTone('busy');
  else if (c.connectedAt) nativeCalls.playTone('end');

  handled.set(c.id, result === 'declined' && c.dir === 'in' ? 'declined' : 'done');
  const dur = c.connectedAt ? Math.round((Date.now() - c.connectedAt) / 1000) : undefined;
  logCall(c, result, dur);
  if (c.dir === 'in' && result === 'missed' && AppState.currentState !== 'active') nativeCalls.showMissed(c.id, c.title, c.video);

  patch({ phase: 'ended', result, endText: END_TEXT[result], minimized: false });
  if (clearTimer) clearTimeout(clearTimer);
  clearTimer = setTimeout(() => {
    clearTimer = null;
    if (get()?.phase === 'ended') useCall.setState({ call: null });
  }, 1600);
}

function ensureService(video: boolean) {
  if (!nativeCalls.available) return;
  if (!nativeCalls.isListening()) startedService = nativeCalls.startListening('Veilchat', video ? 'Video call in progress' : 'Call in progress');
  nativeCalls.setInCall(true, video);
}

/* ------------------------------------------------------------------ public actions */

export type StartResult = 'ok' | 'busy' | 'offline' | 'permission' | 'media' | 'unsupported' | 'empty';

/**
 * Place a call. `chatId`: friend (1-to-1) or group; `members`: for groups, who to ring (max 3 others;
 * defaults to the first 3 other members).
 */
export async function startCall(chatId: string, video: boolean, members?: string[]): Promise<StartResult> {
  if (get() && get()?.phase !== 'ended') return 'busy';
  if (!rtcSupported) return 'unsupported';
  const me = myPeerId();
  if (!me) return 'offline';
  const chat = chatsState().chats.find((c) => c.id === chatId);
  if (!chat || chat.blocked || chat.demo) return 'empty';
  const isGroup = chat.kind === 'group';
  const invitees = isGroup ? (members ?? (chat.members ?? []).filter((m) => m !== me)).filter((m) => m !== me && chat.members?.includes(m)).slice(0, MAX_CALL_PEOPLE - 1) : [chatId];
  if (invitees.length === 0) return 'empty';
  if (!(await permissions(video))) return 'permission';
  const stream = await openMedia(video);
  if (!stream) return 'media';
  if (clearTimer) clearTimeout(clearTimer);
  clearTimer = null;
  localStream = stream;
  joined = true;
  const id = callId();
  const peers: Record<string, CallPeer> = {};
  for (const p of invitees) peers[p] = { id: p, name: nameOf(p, isGroup ? chat : undefined), state: 'calling', mic: true, cam: video, rev: 0 };
  const call: ActiveCall = {
    id,
    video,
    dir: 'out',
    chatId,
    ...(isGroup ? { group: chatId } : {}),
    title: isGroup ? chat.name : peers[chatId]?.name || chat.name,
    callerId: me,
    phase: 'outgoing',
    startedAt: Date.now(),
    muted: false,
    speaker: video,
    camOn: video,
    front: true,
    localRev: 1,
    peers,
    order: invitees,
    minimized: false,
  };
  useCall.setState({ call, error: null });
  const m = [me, ...invitees];
  const invite = () => {
    const c = get();
    if (!c || c.id !== id) return;
    for (const p of Object.values(c.peers)) if (p.state === 'calling') send(p.id, { c: id, k: 'invite', v: video, m, at: call.startedAt, ...(isGroup ? { g: chatId } : {}) });
  };
  invite();
  inviteTimer = setInterval(invite, INVITE_RESEND_MS);
  ringTimer = setTimeout(() => {
    const c = get();
    if (!c || c.id !== id) return;
    for (const p of Object.values(c.peers)) {
      if (p.state === 'calling' || p.state === 'ringing') {
        send(p.id, { c: id, k: 'cancel' });
        send(p.id, { c: id, k: 'missed', v: video, at: call.startedAt, ...(isGroup ? { g: chatId } : {}) }, true);
        patchPeer(p.id, { state: 'noanswer' });
      }
    }
    if (inviteTimer) clearInterval(inviteTimer);
    inviteTimer = null;
    checkDone();
  }, RING_TIMEOUT_MS);
  nativeCalls.audioStart(video);
  nativeCalls.playTone('ringback');
  ensureService(video);
  return 'ok';
}

/** Accept the ringing call. */
export async function acceptCall(): Promise<boolean> {
  const c = get();
  if (!c || c.phase !== 'incoming') return false;
  nativeCalls.stopRinging();
  nativeCalls.hideIncoming();
  if (ringTimer) clearTimeout(ringTimer);
  ringTimer = null;
  patch({ phase: 'connecting', minimized: false });
  const ok = (await permissions(c.video)) && (localStream = await openMedia(c.video)) !== null;
  if (get()?.id !== c.id) {
    releaseMedia();
    return false;
  }
  if (!ok) {
    useCall.setState({ error: c.video ? 'Allow the microphone and camera to answer video calls.' : 'Allow the microphone to answer calls.' });
    declineCall();
    return false;
  }
  joined = true;
  patch({ localRev: 1, camOn: c.video, speaker: c.video });
  nativeCalls.audioStart(c.video);
  nativeCalls.setCallWindow(true, c.video);
  ensureService(c.video);
  // tell everyone in the call; those already in will send me offers
  for (const p of Object.values(c.peers)) if (p.state !== 'declined' && p.state !== 'left') send(p.id, { c: c.id, k: 'join' });
  for (const p of Object.values(c.peers)) if (p.state === 'joined') patchPeer(p.id, { state: 'connecting' });
  // nobody reachable within the connect window → give up
  ringTimer = setTimeout(() => {
    const now = get();
    if (now?.id === c.id && !now.connectedAt) finish('failed');
  }, CONNECT_TIMEOUT_MS + 5_000);
  return true;
}

/** Decline the ringing call. */
export function declineCall(): void {
  const c = get();
  if (!c) return;
  if (c.phase !== 'incoming' && c.phase !== 'connecting') return hangUp();
  send(c.callerId, { c: c.id, k: 'decline' });
  finish('declined');
}

/** Hang up (or cancel an outgoing call). */
export function hangUp(): void {
  const c = get();
  if (!c || c.phase === 'ended') return;
  if (c.phase === 'incoming') return declineCall();
  finish(c.connectedAt ? 'ended' : c.dir === 'out' ? 'cancelled' : 'failed');
}

function broadcastMedia() {
  const c = get();
  if (!c) return;
  for (const p of Object.values(c.peers)) if (['connecting', 'connected', 'reconnecting', 'joined'].includes(p.state)) send(p.id, { c: c.id, k: 'media', a: !c.muted, v: c.video && c.camOn });
}

export function toggleMute() {
  const c = get();
  if (!c || !localStream) return;
  const muted = !c.muted;
  for (const t of localStream.getAudioTracks()) t.enabled = !muted;
  patch({ muted });
  broadcastMedia();
}

export function toggleSpeaker() {
  const c = get();
  if (!c) return;
  nativeCalls.audioSpeaker(!c.speaker);
  patch({ speaker: !c.speaker });
}

export function toggleCamera() {
  const c = get();
  if (!c || !c.video || !localStream) return;
  const camOn = !c.camOn;
  for (const t of localStream.getVideoTracks()) t.enabled = camOn;
  patch({ camOn, localRev: c.localRev + 1 });
  broadcastMedia();
}

export function flipCamera() {
  const c = get();
  if (!c || !c.video || !localStream) return;
  const track = localStream.getVideoTracks()[0] as unknown as { _switchCamera?: () => void } | undefined;
  if (!track?._switchCamera) return;
  track._switchCamera();
  patch({ front: !c.front, localRev: c.localRev + 1 });
}

export function setMinimized(minimized: boolean) {
  patch({ minimized });
}

/** UI: dismiss a finished call immediately */
export function dismissEnded() {
  if (get()?.phase === 'ended') useCall.setState({ call: null });
}

export function clearCallError() {
  useCall.setState({ error: null });
}

/* ------------------------------------------------------------------ incoming signals */

function authorizedInvite(from: string, p: Extract<CallSignal, { k: 'invite' }>, me: string): { group?: ChatPreview; title: string } | null {
  if (p.m[0] !== from || !p.m.includes(me)) return null;
  const chats = chatsState().chats;
  if (p.g) {
    const g = chats.find((c) => c.id === p.g && c.kind === 'group' && !c.left);
    if (!g?.members?.includes(from) || !g.members.includes(me) || !p.m.every((m) => g.members?.includes(m))) return null;
    return { group: g, title: g.name };
  }
  if (p.m.length !== 2) return null;
  const friend = chats.find((c) => c.id === from && c.kind !== 'group' && !c.blocked && !c.demo);
  return friend ? { title: friend.name } : null;
}

function onInvite(from: string, p: Extract<CallSignal, { k: 'invite' }>) {
  const me = myPeerId();
  if (!me) return;
  const c = get();
  if (c?.id === p.c) {
    // re-sent invite: our "ring" was lost
    if (c.phase !== 'ended') send(from, { c: p.c, k: 'ring' });
    return;
  }
  const seen = handled.get(p.c);
  if (seen) {
    if (seen === 'declined') send(from, { c: p.c, k: 'decline' });
    return;
  }
  // A call only rings within its ring window (+ margin for clock skew). Some relays replay
  // "ephemeral" events to new subscriptions, so an old invite must never ring again after a restart.
  if (Math.abs(Date.now() - p.at) > INVITE_MAX_AGE_MS) return;
  if (loggedAlready(p.g ?? from, p.c)) return;
  const auth = authorizedInvite(from, p, me);
  if (!auth) return;
  if (c && c.phase !== 'ended') {
    send(from, { c: p.c, k: 'busy' });
    handled.set(p.c, 'done');
    logCall({ id: p.c, video: p.v, dir: 'in', chatId: p.g ?? from, group: p.g, callerId: from, startedAt: Date.now() }, 'missed');
    return;
  }
  if (clearTimer) clearTimeout(clearTimer);
  clearTimer = null;
  const others = p.m.filter((m) => m !== me);
  const peers: Record<string, CallPeer> = {};
  for (const id of others) peers[id] = { id, name: nameOf(id, auth.group), state: id === from ? 'joined' : 'calling', mic: true, cam: p.v, rev: 0 };
  const callerName = peers[from]?.name ?? 'Unknown';
  joined = false;
  useCall.setState({
    error: null,
    call: {
      id: p.c,
      video: p.v,
      dir: 'in',
      chatId: p.g ?? from,
      ...(p.g ? { group: p.g } : {}),
      title: auth.group ? auth.title : callerName,
      callerId: from,
      phase: 'incoming',
      startedAt: Date.now(),
      muted: false,
      speaker: p.v,
      camOn: p.v,
      front: true,
      localRev: 0,
      peers,
      order: [from, ...others.filter((o) => o !== from)],
      minimized: false,
    },
  });
  send(from, { c: p.c, k: 'ring' });
  if (pendingAnswer?.id === p.c && Date.now() - pendingAnswer.at < 30_000) {
    pendingAnswer = null;
    void acceptCall();
    return;
  }
  nativeCalls.startRinging();
  nativeCalls.setCallWindow(true, false);
  if (AppState.currentState !== 'active') showIncomingNotice();
  ringTimer = setTimeout(() => {
    if (get()?.id === p.c && get()?.phase === 'incoming') finish('missed');
  }, INCOMING_TIMEOUT_MS);
}

function showIncomingNotice() {
  const c = get();
  if (!c || c.phase !== 'incoming') return;
  const caller = c.peers[c.callerId]?.name ?? c.title;
  nativeCalls.showIncoming(c.id, c.group ? c.title : caller, c.video, c.group ? `${caller} · group ${c.video ? 'video' : 'voice'} call` : undefined);
}

/** the call is already in the saved history (persists across restarts, unlike `handled`) */
function loggedAlready(chatId: string, c: string): boolean {
  return (chatsState().messages[chatId] ?? []).some((m) => m.id === `call-${c}`);
}

function onMissedRecord(from: string, p: Extract<CallSignal, { k: 'missed' }>) {
  const cur = get();
  if (cur?.id === p.c) {
    // the caller already gave up on the call that is ringing here (late / replayed invite)
    if (cur.phase === 'incoming' && from === cur.callerId) finish('missed');
    return;
  }
  if (handled.has(p.c)) return;
  const chatId = p.g ?? from;
  const chats = chatsState().chats;
  const ok = p.g
    ? chats.some((c) => c.id === p.g && c.kind === 'group' && c.members?.includes(from))
    : chats.some((c) => c.id === from && c.kind !== 'group' && !c.blocked);
  if (!ok) return;
  // already logged (e.g. replayed after a restart)
  if (loggedAlready(chatId, p.c)) return;
  handled.set(p.c, 'done');
  const at = Math.min(p.at, Date.now());
  logCall({ id: p.c, video: p.v, dir: 'in', chatId, group: p.g, callerId: from, startedAt: at }, 'missed');
  if (AppState.currentState !== 'active' && Date.now() - at < 24 * 3600_000) {
    const name = p.g ? (chats.find((c) => c.id === p.g)?.name ?? 'Group') : nameOf(from);
    nativeCalls.showMissed(p.c, name, p.v);
  }
}

function onSignal(from: string, p: CallSignal) {
  if (p.k === 'invite') return onInvite(from, p);
  if (p.k === 'missed') return onMissedRecord(from, p);
  const c = get();
  if (!c || c.id !== p.c || c.phase === 'ended' || !c.peers[from]) return;
  switch (p.k) {
    case 'ring':
      if (c.peers[from]?.state === 'calling') patchPeer(from, { state: 'ringing' });
      break;
    case 'busy':
      patchPeer(from, { state: 'busy' });
      checkDone();
      break;
    case 'decline':
      patchPeer(from, { state: 'declined' });
      checkDone();
      break;
    case 'cancel':
      if (from === c.callerId && c.dir === 'in' && !joined) finish('missed');
      break;
    case 'join': {
      const st = c.peers[from]?.state;
      if (st === 'connecting' || st === 'connected') break; // duplicate
      if (joined) {
        patchPeer(from, { state: 'connecting' });
        if (c.phase === 'outgoing') {
          nativeCalls.stopRinging(); // ring-back tone
          patch({ phase: 'connecting' });
        }
        void offer(from);
      } else patchPeer(from, { state: 'joined' });
      break;
    }
    case 'offer':
      void onOffer(from, p.sdp);
      break;
    case 'answer':
      void onAnswer(from, p.sdp);
      break;
    case 'ice':
      onIce(from, p.ice);
      break;
    case 'media':
      patchPeer(from, { mic: p.a, cam: p.v });
      break;
    case 'leave':
      closeLink(from);
      patchPeer(from, { state: 'left' });
      checkDone();
      break;
  }
}

/* ------------------------------------------------------------------ wiring */

let wired = false;
/** Register with the engine + Android notification actions. Safe to call repeatedly. */
export function initCalls() {
  if (wired) return;
  wired = true;
  setCallHandler(onSignal);
  // notification buttons (Answer / Decline / tap)
  const act = (a: { action: string; id: string }) => {
    const c = get();
    if (!c && a.action === 'answer' && a.id) pendingAnswer = { id: a.id, at: Date.now() };
    if (!c || (a.id && a.id !== c.id)) return;
    if (a.action === 'answer') void acceptCall();
    else if (a.action === 'decline') declineCall();
  };
  nativeCalls.onAction(act);
  const pending = nativeCalls.takePendingAction();
  if (pending) act(pending);
  // still ringing when the user leaves the app → hand over to the notification
  AppState.addEventListener('change', (s) => {
    const c = get();
    if (!c) return;
    if (s !== 'active' && c.phase === 'incoming') showIncomingNotice();
    if (s === 'active' && c.phase === 'incoming') nativeCalls.hideIncoming();
  });
}

/** test hook */
export const __test = { onSignal, callLogText, resultFromPeers };
