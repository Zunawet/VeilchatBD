const pad = (n: number) => n.toString().padStart(2, '0');

/** "10:25" — Figma time format (24h). */
export function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Chat list: "10:25" for today, "22:20  09/05" otherwise (Figma Card Message). */
export function formatListStamp(ts: number, forceDate: boolean, now: number = Date.now()): { time: string; date?: string } {
  const d = new Date(ts);
  const n = new Date(now);
  const sameDay = d.toDateString() === n.toDateString();
  return { time: formatTime(ts), date: forceDate || !sameDay ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}` : undefined };
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const startOfDay = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** Conversation date separator: "Today", "Yesterday", weekday within a week, "12 Nov" this year, else "12 Nov 2025". */
export function formatDayLabel(ts: number, now: number = Date.now()): string {
  const days = Math.round((startOfDay(now) - startOfDay(ts)) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  const d = new Date(ts);
  if (days > 1 && days < 7) return DAYS[d.getDay()]!;
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === new Date(now).getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/** true when two timestamps fall on different local calendar days */
export const isNewDay = (a: number, b: number) => startOfDay(a) !== startOfDay(b);

export { formatPhoneDisplay } from '@/utils/phone';
