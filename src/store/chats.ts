import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { slotStorage } from '@/accounts/slots';
import type { Chat, Message, MessageStatus } from '@/store/types';

export type ChatPreview = Chat & { last?: { text: string; ts: number; dateShown: boolean } };

const RANK: Record<MessageStatus, number> = { failed: 0, sending: 1, sent: 2, delivered: 3, read: 4 };

type ChatsState = {
  chats: ChatPreview[];
  messages: Record<string, Message[]>;
  /** chat currently on screen (drives read receipts / unread) */
  activeChat: string | null;
  upsertContact: (c: { peerId: string; name?: string; phone?: string; email?: string }) => ChatPreview;
  addOutgoing: (msg: Message) => void;
  /** returns false when the message was already known (dedupe) */
  receive: (msg: Message) => boolean;
  /** monotonic: never downgrades (read > delivered > sent > sending), 'failed' only replaces 'sending' */
  setStatus: (chatId: string, ids: string[], status: MessageStatus) => void;
  /** marks incoming messages read locally; returns their ids (for read receipts) */
  markRead: (chatId: string) => string[];
  setTyping: (chatId: string, typing: boolean) => void;
  touch: (chatId: string, at: number) => void;
  /** live presence of a 1:1 contact; `at` (ms) also advances lastSeen */
  setPresence: (chatId: string, presence: 'online' | 'offline', at: number) => void;
  /** contacts whose last heartbeat is older than `before` (ms) go offline */
  expirePresence: (before: number) => void;
  setActive: (chatId: string | null) => void;
  /** create / update a group row from admin state (members include me) */
  upsertGroup: (g: { id: string; name: string; admin: string; members: string[]; memberNames: Record<string, string>; version: number; left?: boolean }) => ChatPreview;
  /** group receipts: record `member`'s state; the message status becomes the minimum over all other members */
  setMemberReceipt: (chatId: string, ids: string[], member: string, s: 'delivered' | 'read', others: string[]) => void;
  setMuted: (chatId: string, muted: boolean) => void;
  /** per-chat preferences from the Information screen */
  patchChat: (chatId: string, patch: Partial<Pick<ChatPreview, 'protected' | 'hidden' | 'hideHistory' | 'bubble' | 'background' | 'blocked' | 'muted'>>) => void;
  /** delete the row and its history from this device */
  removeChat: (chatId: string) => void;
  /** call history: adds (or replaces, same id) a local call entry; `unread` bumps the badge (missed calls) */
  logCall: (msg: Message, unread: boolean) => void;
  /** long-press Delete: removes the message from this device only */
  deleteMessage: (chatId: string, id: string) => void;
  /** replace everything (demo harness) */
  load: (chats: ChatPreview[], messages: Record<string, Message[]>) => void;
  reset: () => void;
};

const preview = (m: Message) => ({ text: m.text ?? '', ts: m.ts, dateShown: false });
const byRecent = (a: ChatPreview, b: ChatPreview) => (b.last?.ts ?? 0) - (a.last?.ts ?? 0);

export const useChats = create<ChatsState>()(
  persist(
    (set, get) => ({
      chats: [],
      messages: {},
      activeChat: null,
      upsertContact: ({ peerId, name, phone, email }) => {
        const existing = get().chats.find((c) => c.id === peerId);
        if (existing) {
          if ((name && name !== existing.name) || (phone && phone !== existing.phone) || (email && email !== existing.email)) {
            const next = { ...existing, name: name ?? existing.name, phone: phone ?? existing.phone, email: email ?? existing.email };
            set((s) => ({ chats: s.chats.map((c) => (c.id === peerId ? next : c)) }));
            return next;
          }
          return existing;
        }
        const chat: ChatPreview = {
          id: peerId,
          peerId,
          name: name ?? `${peerId.slice(0, 8)}…${peerId.slice(-4)}`,
          phone,
          email,
          unread: 0,
          presence: 'offline',
          typing: false,
        };
        set((s) => ({ chats: [chat, ...s.chats] }));
        return chat;
      },
      addOutgoing: (msg) =>
        set((s) => ({
          messages: { ...s.messages, [msg.chatId]: [...(s.messages[msg.chatId] ?? []), msg] },
          chats: s.chats.map((c) => (c.id === msg.chatId ? { ...c, last: preview(msg) } : c)).sort(byRecent),
        })),
      receive: (msg) => {
        const list = get().messages[msg.chatId] ?? [];
        if (list.some((m) => m.id === msg.id)) return false;
        // keep chronological order even if relays deliver out of order
        const next = [...list, msg].sort((a, b) => a.ts - b.ts);
        const active = get().activeChat === msg.chatId;
        set((s) => ({
          messages: { ...s.messages, [msg.chatId]: next },
          chats: s.chats
            .map((c) =>
              c.id === msg.chatId
                ? { ...c, typing: false, unread: active ? 0 : c.unread + 1, last: next[next.length - 1] === msg ? preview(msg) : c.last }
                : c,
            )
            .sort(byRecent),
        }));
        return true;
      },
      setStatus: (chatId, ids, status) => {
        const want = new Set(ids);
        set((s) => ({
          messages: {
            ...s.messages,
            [chatId]: (s.messages[chatId] ?? []).map((m) => {
              if (!want.has(m.id)) return m;
              if (status === 'failed') return m.status === 'sending' ? { ...m, status } : m;
              return RANK[status] > RANK[m.status] ? { ...m, status } : m;
            }),
          },
        }));
      },
      markRead: (chatId) => {
        const list = get().messages[chatId] ?? [];
        const ids = list.filter((m) => m.from !== 'me' && m.status !== 'read').map((m) => m.id);
        if (ids.length === 0 && !get().chats.find((c) => c.id === chatId)?.unread) return [];
        set((s) => ({
          messages: { ...s.messages, [chatId]: list.map((m) => (ids.includes(m.id) ? { ...m, status: 'read' as const } : m)) },
          chats: s.chats.map((c) => (c.id === chatId ? { ...c, unread: 0 } : c)),
        }));
        // call history entries are local — never send read receipts for them
        const calls = new Set(list.filter((m) => m.kind === 'call').map((m) => m.id));
        return ids.filter((id) => !calls.has(id));
      },
      setTyping: (chatId, typing) =>
        set((s) => ({ chats: s.chats.map((c) => (c.id === chatId && c.typing !== typing ? { ...c, typing } : c)) })),
      touch: (chatId, at) =>
        set((s) => ({ chats: s.chats.map((c) => (c.id === chatId ? { ...c, lastSeen: Math.max(c.lastSeen ?? 0, at) } : c)) })),
      setPresence: (chatId, presence, at) =>
        set((s) => ({
          chats: s.chats.map((c) => {
            if (c.id !== chatId || c.kind === 'group') return c;
            const lastSeen = Math.max(c.lastSeen ?? 0, at);
            return c.presence === presence && c.lastSeen === lastSeen ? c : { ...c, presence, lastSeen };
          }),
        })),
      expirePresence: (before) =>
        set((s) => (s.chats.some((c) => c.presence === 'online' && (c.lastSeen ?? 0) < before) ? { chats: s.chats.map((c) => (c.presence === 'online' && (c.lastSeen ?? 0) < before ? { ...c, presence: 'offline' as const } : c)) } : s)),
      setActive: (activeChat) => set({ activeChat }),
      upsertGroup: (g) => {
        const existing = get().chats.find((c) => c.id === g.id);
        const next: ChatPreview = {
          ...(existing ?? { unread: 0, presence: 'offline' as const, typing: false }),
          id: g.id,
          peerId: g.id,
          kind: 'group',
          name: g.name,
          admin: g.admin,
          members: g.members,
          memberNames: g.memberNames,
          version: g.version,
          left: g.left ?? false,
        };
        set((s) => ({ chats: existing ? s.chats.map((c) => (c.id === g.id ? next : c)) : [next, ...s.chats] }));
        return next;
      },
      setMemberReceipt: (chatId, ids, member, st, others) => {
        const want = new Set(ids);
        set((s) => ({
          messages: {
            ...s.messages,
            [chatId]: (s.messages[chatId] ?? []).map((m) => {
              if (!want.has(m.id) || m.from !== 'me') return m;
              const prev = m.rcpts?.[member];
              if (prev === 'read' || prev === st) return m;
              const rcpts = { ...m.rcpts, [member]: st };
              // every other member has reached at least `lvl` (read implies delivered)
              const allAt = (lvl: 'delivered' | 'read') => others.length > 0 && others.every((o) => rcpts[o] === 'read' || (lvl === 'delivered' && rcpts[o] === 'delivered'));
              const agg: MessageStatus = allAt('read') ? 'read' : allAt('delivered') ? 'delivered' : m.status;
              return { ...m, rcpts, status: RANK[agg] > RANK[m.status] ? agg : m.status };
            }),
          },
        }));
      },
      setMuted: (chatId, muted) => set((s) => ({ chats: s.chats.map((c) => (c.id === chatId ? { ...c, muted } : c)) })),
      patchChat: (chatId, patch) => set((s) => ({ chats: s.chats.map((c) => (c.id === chatId ? { ...c, ...patch } : c)) })),
      removeChat: (chatId) =>
        set((s) => {
          const messages = { ...s.messages };
          delete messages[chatId];
          return { chats: s.chats.filter((c) => c.id !== chatId), messages, activeChat: s.activeChat === chatId ? null : s.activeChat };
        }),
      deleteMessage: (chatId, id) =>
        set((s) => {
          const list = (s.messages[chatId] ?? []).filter((m) => m.id !== id);
          const last = list[list.length - 1];
          return {
            messages: { ...s.messages, [chatId]: list },
            chats: s.chats.map((c) => (c.id === chatId ? { ...c, last: last ? preview(last) : undefined } : c)),
          };
        }),
      logCall: (msg, unread) =>
        set((s) => {
          const list = s.messages[msg.chatId] ?? [];
          const known = list.some((m) => m.id === msg.id);
          // keep the list in time order (a late "missed" record may be older than newer messages)
          const next = (known ? list.map((m) => (m.id === msg.id ? msg : m)) : [...list, msg]).sort((a, b) => a.ts - b.ts);
          const last = next[next.length - 1];
          const bump = unread && !known && s.activeChat !== msg.chatId;
          return {
            messages: { ...s.messages, [msg.chatId]: next },
            chats: s.chats
              .map((c) => (c.id === msg.chatId ? { ...c, unread: bump ? c.unread + 1 : c.unread, last: last ? preview(last) : c.last } : c))
              .sort(byRecent),
          };
        }),
      load: (chats, messages) => set({ chats, messages }),
      reset: () => set({ chats: [], messages: {}, activeChat: null }),
    }),
    {
      name: 'echat.chats',
      storage: createJSONStorage(() => slotStorage),
      // typing / active chat are transient; demo rows never persist
      partialize: (s) => ({
        chats: s.chats.filter((c) => !c.demo).map((c) => ({ ...c, typing: false, presence: 'offline' as const })),
        messages: Object.fromEntries(Object.entries(s.messages).filter(([id]) => !s.chats.find((c) => c.id === id && c.demo))),
      }),
    },
  ),
);
