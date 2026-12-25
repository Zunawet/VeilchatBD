import type { ChatPreview } from '@/store/chats';
import { formatTime } from '@/utils/format';

const DAY = 86_400_000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function startOfDay(ts: number) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Telegram chat-list stamp: today → time, this week → weekday, older → M/D (or M/D/YY). */
export function listStamp(ts: number, now = Date.now()): string {
  const today = startOfDay(now);
  if (ts >= today) return formatTime(ts);
  if (ts >= today - 6 * DAY) return WEEKDAYS[new Date(ts).getDay()];
  const d = new Date(ts);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return sameYear ? `${d.getMonth() + 1}/${d.getDate()}` : `${d.getMonth() + 1}/${d.getDate()}/${String(d.getFullYear()).slice(2)}`;
}

/** Telegram presence line: online · last seen just now · N minutes ago · at 21:22 · yesterday at · recently. */
export function presenceText(chat: Pick<ChatPreview, 'presence' | 'lastSeen' | 'typing' | 'kind' | 'members'>, now = Date.now()): string {
  if (chat.kind === 'group') {
    const n = chat.members?.length ?? 0;
    return `${n} member${n === 1 ? '' : 's'}`;
  }
  if (chat.typing) return 'typing…';
  if (chat.presence === 'online') return 'online';
  const seen = chat.lastSeen;
  if (!seen) return 'last seen recently';
  const diff = now - seen;
  if (diff < 60_000) return 'last seen just now';
  if (diff < 3_600_000) {
    const m = Math.round(diff / 60_000);
    return `last seen ${m} minute${m === 1 ? '' : 's'} ago`;
  }
  const today = startOfDay(now);
  if (seen >= today) {
    const h = Math.round(diff / 3_600_000);
    return h <= 5 ? `last seen ${h} hour${h === 1 ? '' : 's'} ago` : `last seen at ${formatTime(seen)}`;
  }
  if (seen >= today - DAY) return `last seen yesterday at ${formatTime(seen)}`;
  if (seen >= today - 6 * DAY) return 'last seen within a week';
  return 'last seen recently';
}

export function dayLabel(ts: number, now = Date.now()): string {
  const today = startOfDay(now);
  if (ts >= today) return 'Today';
  if (ts >= today - DAY) return 'Yesterday';
  const d = new Date(ts);
  const month = d.toLocaleString('en-US', { month: 'long' });
  return d.getFullYear() === new Date(now).getFullYear() ? `${month} ${d.getDate()}` : `${month} ${d.getDate()}, ${d.getFullYear()}`;
}

export const sameDay = (a: number, b: number) => startOfDay(a) === startOfDay(b);
