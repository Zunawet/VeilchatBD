import { useCallback, useMemo } from 'react';

import { markChatRead } from '@/p2p/engine';
import { useChats, type ChatPreview } from '@/store/chats';
import { useSettings } from '@/store/settings';
import { confirmAction, notice } from '@/utils/notice';
import type { RowAction, RowModel } from '@/wegram/ChatRow';
import { MAX_PINS, SAVED_ID, useWegram } from '@/wegram/store';

export type Folder = 'all' | 'personal' | 'groups' | 'unread';

/** Saved Messages as a chat-list row. */
export function useSavedChat(): ChatPreview {
  const saved = useWegram((s) => s.saved);
  return useMemo(() => {
    const last = saved[saved.length - 1];
    return { id: SAVED_ID, name: 'Saved Messages', peerId: SAVED_ID, unread: 0, presence: 'offline', typing: false, last: last ? { text: last.text, ts: last.ts, dateShown: false } : undefined };
  }, [saved]);
}

/** Rows for the Chats tab (archived = false) or the Archived Chats screen. */
export function useChatModels({ archived, folder = 'all', query = '' }: { archived: boolean; folder?: Folder; query?: string }) {
  const chats = useChats((s) => s.chats);
  const messages = useChats((s) => s.messages);
  const hideAll = useSettings((s) => s.hideHistory);
  const pinned = useWegram((s) => s.pinned);
  const archivedIds = useWegram((s) => s.archived);
  const marked = useWegram((s) => s.markedUnread);
  const savedChat = useSavedChat();

  return useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool: ChatPreview[] = [...(archived ? [] : [savedChat]), ...chats];
    const rows: RowModel[] = [];
    for (const chat of pool) {
      const saved = chat.id === SAVED_ID;
      const isArchived = archivedIds.includes(chat.id);
      if (!q && isArchived !== archived) continue;
      if (!q && chat.hidden) continue;
      if (q && !(chat.name.toLowerCase().includes(q) || (chat.last?.text ?? '').toLowerCase().includes(q))) continue;
      if (!saved && !q) {
        if (folder === 'personal' && chat.kind === 'group') continue;
        if (folder === 'groups' && chat.kind !== 'group') continue;
        if (folder === 'unread' && !(chat.unread > 0 || marked.includes(chat.id))) continue;
      } else if (saved && folder !== 'all' && !q) continue;
      const list = messages[chat.id];
      const last = list?.[list.length - 1];
      const hidden = hideAll || chat.hideHistory || chat.protected;
      const preview = saved ? (chat.last?.text ?? 'Forward messages here for quick access') : hidden ? (chat.protected ? 'Locked chat' : 'Message') : (chat.last?.text ?? (chat.kind === 'group' ? 'Group created' : 'Say hi 👋'));
      const sender = chat.kind === 'group' && last && !hidden ? (last.from === 'me' ? 'You' : (last.senderName ?? '')) || undefined : undefined;
      rows.push({
        chat,
        preview,
        sender,
        lastMine: last && last.from === 'me' && chat.last && last.ts === chat.last.ts ? last.status : undefined,
        pinned: pinned.includes(chat.id),
        archived: isArchived,
        marked: marked.includes(chat.id),
        saved,
      });
    }
    const pinRank = (id: string) => pinned.indexOf(id);
    rows.sort((a, b) => {
      const pa = a.pinned && !archived ? pinRank(a.chat.id) : -1;
      const pb = b.pinned && !archived ? pinRank(b.chat.id) : -1;
      if (pa >= 0 || pb >= 0) return pa < 0 ? 1 : pb < 0 ? -1 : pa - pb;
      return (b.chat.last?.ts ?? 0) - (a.chat.last?.ts ?? 0);
    });
    return rows;
  }, [chats, messages, hideAll, pinned, archivedIds, marked, savedChat, archived, folder, query]);
}

/** Swipe / menu actions on a chat row. */
export function useRowActions() {
  const setMuted = useChats((s) => s.setMuted);
  const removeChat = useChats((s) => s.removeChat);
  return useCallback(
    (id: string, a: RowAction) => {
      const wg = useWegram.getState();
      const chat = useChats.getState().chats.find((c) => c.id === id);
      switch (a) {
        case 'mute':
          if (chat) setMuted(id, !chat.muted);
          return;
        case 'delete':
          if (id === SAVED_ID) {
            void confirmAction('Clear Saved Messages?', 'All saved messages are removed from this device.', 'Clear').then((ok) => ok && useWegram.setState({ saved: [] }));
            return;
          }
          if (!chat) return;
          void confirmAction(chat.kind === 'group' ? 'Delete group?' : 'Delete chat?', `Messages with ${chat.name} are removed from this device. This can’t be undone.`, 'Delete').then((ok) => {
            if (!ok) return;
            removeChat(id);
            wg.forget(id);
          });
          return;
        case 'archive':
        case 'unarchive':
          wg.toggleArchive(id);
          return;
        case 'unread':
          wg.setMarkedUnread(id, true);
          return;
        case 'read':
          wg.setMarkedUnread(id, false);
          if (chat?.unread) markChatRead(id);
          return;
        case 'pin':
        case 'unpin':
          if (!wg.togglePin(id)) notice('Pin limit reached', `You can pin up to ${MAX_PINS} chats at the top of the list. Unpin one first.`);
          return;
      }
    },
    [setMuted, removeChat],
  );
}
