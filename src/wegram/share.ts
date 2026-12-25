import * as Clipboard from 'expo-clipboard';
import { Share } from 'react-native';

import { inviteLink } from '@/p2p/invite';
import { useIdentity } from '@/store/identity';
import { notice } from '@/utils/notice';

/** Share my invite link (system sheet; falls back to copying it). */
export async function shareInvite(): Promise<void> {
  const me = useIdentity.getState().identity;
  if (!me) return;
  const link = inviteLink(me.publicKey, me.displayName);
  try {
    await Share.share({ message: `Chat with me on Veilgram (end-to-end encrypted): ${link}` });
  } catch {
    await Clipboard.setStringAsync(link);
    notice('Invite link copied', 'Paste it in any app to invite a friend.');
  }
}
