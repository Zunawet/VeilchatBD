/**
 * Demo content copied verbatim from Figma frames "Chats" and "Chats / Conversation"
 * (used for first-run demo + the side-by-side comparison harness).
 */
import type { Chat, Message } from '@/store/types';

const day = (d: number, m: number, h: number, min: number) => new Date(2024, m - 1, d, h, min).getTime();
/** David's thread is "today" in the Figma frames (time only, no date). */
const today = (h: number, min: number) => {
  const d = new Date();
  d.setHours(h, min, 0, 0);
  return d.getTime();
};

export const seedChats: (Chat & { last: { text: string; ts: number; dateShown: boolean } })[] = [
  { id: 'david', name: 'David Wayne', peerId: '', phone: '(+44) 50 9285 3022', avatar: 'davidWayne', unread: 5, presence: 'offline', typing: false, last: { text: 'Thanks a bunch! Have a great day! 😊', ts: today(10, 25), dateShown: false } },
  { id: 'edward', name: 'Edward Davidson', peerId: '', avatar: 'edwardDavidson', unread: 12, presence: 'offline', typing: false, last: { text: 'Great, thanks so much! 💫', ts: day(9, 5, 22, 20), dateShown: true } },
  { id: 'angela', name: 'Angela Kelly', peerId: '', avatar: 'angelaKelly', unread: 1, presence: 'offline', typing: false, last: { text: 'Appreciate it! See you soon! 🚀', ts: day(8, 5, 10, 45), dateShown: true } },
  { id: 'jean', name: 'Jean Dare', peerId: '', avatar: 'jeanDare', unread: 0, presence: 'offline', typing: false, last: { text: 'Hooray! 🎉', ts: day(5, 5, 20, 10), dateShown: true } },
  { id: 'dennis', name: 'Dennis Borer', peerId: '', avatar: 'dennisBorer', unread: 0, presence: 'offline', typing: false, last: { text: 'Your order has been successfully delivered', ts: day(5, 5, 17, 2), dateShown: true } },
  { id: 'cayla', name: 'Cayla Rath', peerId: '', avatar: 'caylaRath', unread: 0, presence: 'offline', typing: false, last: { text: 'See you soon!', ts: day(5, 5, 11, 20), dateShown: true } },
  { id: 'erin', name: 'Erin Turcotte', peerId: '', avatar: 'erinTurcotte', unread: 0, presence: 'offline', typing: false, last: { text: "I'm ready to drop off your delivery. 👍", ts: day(2, 5, 19, 35), dateShown: true } },
  { id: 'rodolfo', name: 'Rodolfo Walter', peerId: '', avatar: 'rodolfoWalter', unread: 0, presence: 'offline', typing: false, last: { text: 'Appreciate it! Hope you enjoy it!', ts: day(1, 5, 7, 55), dateShown: true } },
];

const t = (h: number, m: number) => today(h, m);
export const seedConversation: Message[] = [
  { id: 's1', chatId: 'david', from: 'david', kind: 'text', text: "This is your delivery driver from Speedy Chow. I'm just around the corner from your place. 😊", ts: t(10, 10), status: 'read' },
  { id: 's2', chatId: 'david', from: 'me', kind: 'text', text: 'Hi!', ts: t(10, 10), status: 'read' },
  { id: 's3', chatId: 'david', from: 'me', kind: 'text', text: "Awesome, thanks for letting me know! Can't wait for my delivery. 🎉", ts: t(10, 11), status: 'read' },
  { id: 's4', chatId: 'david', from: 'david', kind: 'text', text: "No problem at all!\nI'll be there in about 15 minutes.", ts: t(10, 11), status: 'read' },
  { id: 's5', chatId: 'david', from: 'david', kind: 'text', text: "I'll text you when I arrive.", ts: t(10, 11), status: 'read' },
  { id: 's6', chatId: 'david', from: 'me', kind: 'text', text: 'Great! 😊', ts: t(10, 12), status: 'read' },
];
