import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { BubblesSkeleton, RowSkeletonList } from '@/components/motion/Skeleton';
import { useFrameInsets } from '@/hooks/useInsets';

import { isPeerId } from '@/p2p/crypto';
import { addFriend, engineReady } from '@/p2p/engine';
import { setPendingInvite } from '@/p2p/invite';
import { useSettings } from '@/store/settings';
import { useIdentity } from '@/store/identity';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { chatsHome, chatHref } from '@/wegram/mode';

/** Invite link target: veilchat://add/<peerId>?n=<name>  (web: /add/<peerId>?n=<name>). */
export default function AddFromLink() {
  const { peer, n } = useLocalSearchParams<{ peer: string; n?: string }>();
  const signedIn = useSettings((s) => s.signedIn);
  const stored = useIdentity((s) => s.identity);
  const identity = signedIn ? stored : null;
  const { colors } = useTheme();
  const { topShift } = useFrameInsets();
  const id = (peer ?? '').toLowerCase();
  const bad = identity !== null && (!isPeerId(id) || id === identity.publicKey);

  useEffect(() => {
    if (!identity || bad) return;
    let alive = true;
    const go = async () => {
      // wait for the engine (started by the root layout) so the hello is sealed with our key
      await engineReady();
      await addFriend(id, n ? n.slice(0, 64) : undefined);
      if (alive) router.replace(chatHref(id));
    };
    void go();
    return () => {
      alive = false;
    };
  }, [identity, id, n, bad]);

  if (!identity) {
    // keep the invite: completeSignIn opens it right after login / registration
    if (isPeerId(id)) setPendingInvite({ peerId: id, name: n ? n.slice(0, 64) : undefined });
    return <Redirect href="/login" />;
  }
  if (bad) return <Redirect href={chatsHome()} />;
  // connecting + sending the friend request takes a moment: show the chat it's about to open
  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg, paddingTop: topShift + metrics.page.headerTop }]}>
      <RowSkeletonList rows={1} label="Adding friend" />
      <View style={layoutStyles.fill} />
      <BubblesSkeleton label="Opening chat" />
    </View>
  );
}
