/**
 * Veilgram local state: chat-list organisation (pin / archive / mark unread), Saved Messages and
 * Appearance. Chats, contacts and messages themselves are the shared Veilchat stores — switching
 * between Veilchat and Veilgram never copies or loses data.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { slotStorage } from '@/accounts/slots';
export type WgAccent = 'blue' | 'cyan' | 'violet' | 'pink' | 'orange' | 'green';

export type SavedMessage = { id: string; text: string; ts: number; forwardedFrom?: string };

export const SAVED_ID = 'saved';
export const MAX_PINS = 5;

type WegramState = {
  accent: WgAccent;
  /** index into TEXT_SIZES */
  textSize: number;
  pinned: string[];
  archived: string[];
  markedUnread: string[];
  saved: SavedMessage[];
  /** Chats tab folder */
  folder: 'all' | 'personal' | 'groups' | 'unread';
  setAccent: (a: WgAccent) => void;
  setTextSize: (i: number) => void;
  togglePin: (id: string) => boolean;
  toggleArchive: (id: string) => void;
  setMarkedUnread: (id: string, on: boolean) => void;
  addSaved: (text: string, forwardedFrom?: string) => void;
  removeSaved: (id: string) => void;
  setFolder: (f: WegramState['folder']) => void;
  forget: (id: string) => void;
};

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export const useWegram = create<WegramState>()(
  persist(
    (set, get) => ({
      accent: 'blue',
      textSize: 2,
      pinned: [SAVED_ID],
      archived: [],
      markedUnread: [],
      saved: [],
      folder: 'all',
      setAccent: (accent) => set({ accent }),
      setTextSize: (textSize) => set({ textSize }),
      togglePin: (id) => {
        const { pinned } = get();
        if (pinned.includes(id)) {
          set({ pinned: pinned.filter((p) => p !== id) });
          return true;
        }
        if (pinned.length >= MAX_PINS) return false;
        set({ pinned: [id, ...pinned] });
        return true;
      },
      toggleArchive: (id) =>
        set((s) => (s.archived.includes(id) ? { archived: s.archived.filter((a) => a !== id) } : { archived: [id, ...s.archived], pinned: s.pinned.filter((p) => p !== id) })),
      setMarkedUnread: (id, on) => set((s) => ({ markedUnread: on ? [...new Set([...s.markedUnread, id])] : s.markedUnread.filter((m) => m !== id) })),
      addSaved: (text, forwardedFrom) => set((s) => ({ saved: [...s.saved, { id: uid(), text, ts: Date.now(), forwardedFrom }] })),
      removeSaved: (id) => set((s) => ({ saved: s.saved.filter((m) => m.id !== id) })),
      setFolder: (folder) => set({ folder }),
      forget: (id) => set((s) => ({ pinned: s.pinned.filter((p) => p !== id), archived: s.archived.filter((a) => a !== id), markedUnread: s.markedUnread.filter((m) => m !== id) })),
    }),
    { name: 'echat.wegram', storage: createJSONStorage(() => slotStorage), version: 1 },
  ),
);
