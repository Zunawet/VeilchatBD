import type { Message } from '@/store/types';

/** Deterministic mock history for FlashList stress tests (5,000 messages, paged oldest-first). */
export const MOCK_HISTORY_SIZE = 5000;
export const HISTORY_PAGE = 50;

const LINES = [
  'On my way.',
  'Sounds good!',
  'Can you share the address again?',
  'Thanks, see you soon!',
  "I'll be there in about 15 minutes.",
  'Great! 😊',
];
const MINUTE = 60_000;

/** Returns the page of messages that sits immediately before `beforeIndex` (0 = oldest). */
export function mockPage(chatId: string, peer: string, beforeIndex: number, anchorTs: number): Message[] {
  const start = Math.max(0, beforeIndex - HISTORY_PAGE);
  const out: Message[] = [];
  for (let i = start; i < beforeIndex; i++) {
    out.push({
      id: `h-${chatId}-${i}`,
      chatId,
      from: i % 3 === 0 ? 'me' : peer,
      kind: 'text',
      text: LINES[i % LINES.length],
      ts: anchorTs - (MOCK_HISTORY_SIZE - i) * MINUTE,
      status: 'read',
    });
  }
  return out;
}
