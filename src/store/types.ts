import type { AvatarKey } from '@/theme/assets';

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
export type MessageKind = 'text' | 'image' | 'voice' | 'file' | 'call';

/** Call history entry (a local, never-sent message of kind 'call'). */
export type CallResult = 'ended' | 'missed' | 'declined' | 'noanswer' | 'busy' | 'cancelled' | 'failed';
export type CallLog = { video: boolean; dir: 'in' | 'out'; result: CallResult; /** seconds connected */ dur?: number; group?: boolean };

export type Message = {
  /** sender-generated id, stable across devices (dedupe key) */
  id: string;
  /** chat id == peer Ed25519 public key (hex) */
  chatId: string;
  /** 'me' or the sender's peer id */
  from: string;
  kind: MessageKind;
  text?: string;
  /** sender clock, epoch ms */
  ts: number;
  /** outgoing: delivery state; incoming: 'delivered' until we have read it, then 'read' */
  status: MessageStatus;
  /** group messages: sender's display name at send time */
  senderName?: string;
  /** outgoing group messages: per-member receipts (aggregate goes to `status`) */
  rcpts?: Record<string, 'delivered' | 'read'>;
  /** swipe-to-reply / long-press Reply: the quoted message */
  replyTo?: { id: string; text: string; name: string };
  /** kind 'call': what happened (text holds the same as a readable line for previews / old builds) */
  call?: CallLog;
};

export type Presence = 'online' | 'relay' | 'offline';

export type Chat = {
  /** == peerId */
  id: string;
  name: string;
  /** peer Ed25519 public key (hex) */
  peerId: string;
  phone?: string;
  /** contact's verified sign-in email (from their hello / messages) */
  email?: string;
  avatar?: AvatarKey;
  unread: number;
  presence: Presence;
  typing: boolean;
  /** epoch ms of the last event seen from this peer (presence) */
  lastSeen?: number;
  /** demo rows used only by the Figma comparison harness */
  demo?: boolean;
  /** 'group' rows live in the Groups tab; absent = 1:1 chat */
  kind?: 'direct' | 'group';
  /** groups: member peer ids (including me) and their names as announced by the admin */
  members?: string[];
  memberNames?: Record<string, string>;
  /** groups: admin peer id (only the admin can rename / add / remove) */
  admin?: string;
  /** groups: state version from the admin (stale updates are ignored) */
  version?: number;
  /** groups: true after I left or was removed (read-only history) */
  left?: boolean;
  /** "Mute Notification" on the user / group information screen */
  muted?: boolean;
  /** Information screen: open only after PIN / biometrics */
  protected?: boolean;
  /** Information screen: hidden from the list (still found by search) */
  hidden?: boolean;
  /** Information screen: list hides this chat's preview */
  hideHistory?: boolean;
  /** Custom Color Chat: outgoing bubble colour */
  bubble?: BubbleColor;
  /** Custom Background Chat: local image uri */
  background?: string;
  /** Block: incoming messages are dropped, sending is disabled */
  blocked?: boolean;
};

/** Custom Color Chat swatches (palette keys resolved in tokens.bubbleSwatches) */
export type BubbleColor = 'blue' | 'slate' | 'lightBlue' | 'green' | 'red';
