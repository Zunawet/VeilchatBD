import { useMemo } from 'react';

import { useChats } from '@/store/chats';
import type { ChatPreview } from '@/store/chats';
import type { Message } from '@/store/types';

export type CallEntry = { msg: Message; chat: ChatPreview | undefined };

/** All call history entries, newest first (from the local call messages in every chat). */
export function useCallHistory(filter: 'all' | 'missed' = 'all'): CallEntry[] {
  const messages = useChats((s) => s.messages);
  const chats = useChats((s) => s.chats);
  return useMemo(() => {
    const byId = new Map(chats.map((c) => [c.id, c]));
    const out: CallEntry[] = [];
    for (const list of Object.values(messages)) {
      for (const m of list) {
        if (m.kind !== 'call' || !m.call) continue;
        if (filter === 'missed' && !(m.call.dir === 'in' && m.call.result === 'missed')) continue;
        out.push({ msg: m, chat: byId.get(m.chatId) });
      }
    }
    return out.sort((a, b) => b.msg.ts - a.msg.ts).slice(0, 300);
  }, [messages, chats, filter]);
}

/** "12:41 · 3 min" style duration */
export function durationText(sec?: number): string {
  if (!sec) return '';
  if (sec < 60) return `${sec} sec`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}
