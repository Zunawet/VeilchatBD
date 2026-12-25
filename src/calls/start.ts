import { router } from 'expo-router';

import { startCall, type StartResult } from '@/calls/manager';
import { myPeerId } from '@/p2p/engine';
import { MAX_CALL_PEOPLE } from '@/p2p/protocol';
import { useChats } from '@/store/chats';
import { notice } from '@/utils/notice';

const MESSAGES: Record<Exclude<StartResult, 'ok'>, [string, string]> = {
  busy: ['Already in a call', 'Finish the current call first.'],
  offline: ['Not connected yet', 'Veilchat is still connecting. Try again in a moment.'],
  permission: ['Permission needed', 'Allow the microphone (and the camera for video calls) in Android settings to make calls.'],
  media: ['Can’t start the call', 'The microphone or camera is unavailable — another app may be using it.'],
  unsupported: ['Calls aren’t available here', 'This browser doesn’t support calls. Use the Android app.'],
  empty: ['Nobody to call', 'There’s no one in this chat to call.'],
};

/**
 * Call button handler for both interfaces. Groups with more than 3 other members open the picker
 * (a call holds up to 4 people including you).
 */
export async function placeCall(chatId: string, video: boolean, members?: string[]) {
  const chat = useChats.getState().chats.find((c) => c.id === chatId);
  if (chat?.kind === 'group' && !members) {
    const me = myPeerId();
    const others = (chat.members ?? []).filter((m) => m !== me);
    if (others.length > MAX_CALL_PEOPLE - 1) {
      router.push({ pathname: '/call-pick', params: { id: chatId, video: video ? '1' : '0' } });
      return;
    }
  }
  const r = await startCall(chatId, video, members);
  if (r !== 'ok') notice(...MESSAGES[r]);
}
