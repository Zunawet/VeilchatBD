import { ChatList } from '@/wegram/ChatList';

/** Archived Chats (Telegram): chats moved out of the main list; new messages keep them here. */
export default function WegramArchived() {
  return <ChatList archived />;
}
