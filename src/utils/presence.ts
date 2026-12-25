import { useEffect, useState } from 'react';

import type { ChatPreview } from '@/store/chats';
import { useSettings } from '@/store/settings';
import { presenceText } from '@/wegram/format';

/** Re-renders every `ms` so relative stamps ("last seen 3 minutes ago") stay true. */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

type PresenceChat = Pick<ChatPreview, 'presence' | 'lastSeen' | 'typing' | 'kind' | 'members'>;

/**
 * Whether to show a contact as online, plus the status line. Like Telegram, hiding your own
 * "Last Seen & Online" (Privacy) also hides everyone else's from you.
 */
export function usePresence(chat: PresenceChat | undefined | null) {
  const share = useSettings((s) => s.showOnline);
  const now = useNow();
  if (!chat) return { online: false, text: '' };
  const online = share && chat.kind !== 'group' && chat.presence === 'online';
  const text = share || chat.kind === 'group' ? presenceText(chat, now) : chat.typing ? 'typing…' : 'last seen recently';
  return { online, text };
}

/** Just the dot (no ticking clock) — for list rows. */
export function useOnline(chat: Pick<ChatPreview, 'presence' | 'kind'> | undefined | null) {
  const share = useSettings((s) => s.showOnline);
  return !!chat && share && chat.kind !== 'group' && chat.presence === 'online';
}
