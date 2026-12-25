import { FlashList } from '@shopify/flash-list';
import { ElsewhereBanner } from '@/components/accounts/ElsewhereBanner';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { AccessibilityInfo, Share, StyleSheet, View } from 'react-native';

import { SwipeableChatRow } from '@/components/chats/SwipeableChatRow';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { TabHeader } from '@/components/TabHeader';
import { Icon } from '@/components/icons/Icon';
import { GradientButton } from '@/components/ui/Buttons';
import { Pressable } from '@/components/ui/Pressable';
import { inviteLink } from '@/p2p/invite';
import { useIdentity } from '@/store/identity';
import { motion } from '@/theme/motion';
import { Text } from '@/components/ui/Text';
import { useChats, type ChatPreview } from '@/store/chats';
import { useTheme } from '@/theme/ThemeProvider';
import { Rise, Swap } from '@/motion/kit';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { states } from '@/theme/tokens';
import { ListRowEnter } from '@/components/motion/LayoutSafeEnter';
import { NO_PIN } from '@/theme/lists';
import { RowSkeletonList } from '@/components/motion/Skeleton';
import { Float } from '@/components/motion/Float';
import { useChatsHydrated } from '@/hooks/useHydrated';

const C = metrics.chats;

/** first-paint stagger window: rows mounted later (scrolling) appear without delay */
const STAGGER_WINDOW = motion.stagger * motion.staggerMax + motion.screen;

/** Frames: Chats · Chats / Click Add · Chats / Click Search · Add Function / Hover. */
export default function ChatsScreen() {
  const refresh = usePullRefresh();
  const { colors } = useTheme();
  const hydrated = useChatsHydrated();
  const all = useChats((s) => s.chats);
  // groups live in the Groups tab (Figma Chats frame lists 1:1 chats only)
  const chats = useMemo(() => all.filter((c) => c.kind !== 'group'), [all]);
  const [query, setQuery] = useState('');
  const me = useIdentity((s) => s.identity);
  const stagger = useRef(true);
  useEffect(() => {
    const t = setTimeout(() => (stagger.current = false), STAGGER_WINDOW);
    return () => clearTimeout(t);
  }, []);

  const data = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Hide Chat: hidden rows only come back through search
    if (!q) return chats.filter((c) => !c.hidden);
    return chats.filter((c) => c.name.toLowerCase().includes(q) || (c.last?.text ?? '').toLowerCase().includes(q));
  }, [chats, query]);

  const open = useCallback((id: string) => router.push({ pathname: '/chat/[id]', params: { id } }), []);
  const renderItem = useCallback(
    ({ item, index }: { item: ChatPreview; index: number }) =>
      stagger.current && index < motion.staggerMax ? (
        <ListRowEnter index={index}>
          <SwipeableChatRow chat={item} onPress={open} />
        </ListRowEnter>
      ) : (
        <SwipeableChatRow chat={item} onPress={open} />
      ),
    [open],
  );
  const [copied, setCopied] = useState(false);
  const shareInvite = async () => {
    if (!me) return;
    const link = inviteLink(me.publicKey, me.displayName);
    try {
      await Share.share({ message: `Chat with me on Veilchat (end-to-end encrypted): ${link}` });
    } catch {
      // Share sheet unavailable or denied (e.g. desktop browser) → copy the link instead.
      await Clipboard.setStringAsync(link);
      setCopied(true);
      AccessibilityInfo.announceForAccessibility('Invite link copied');
      setTimeout(() => setCopied(false), motion.toast);
    }
  };

  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <TabHeader query={query} setQuery={setQuery} searchLabel="Search chats" />
      {!query ? <ElsewhereBanner /> : null}

      <FlashList
        refreshControl={refresh}
          // FlashList v2 keeps the visible rows pinned when data changes (on by default). For these lists that
          // means a chat moving to the top (every new message) scrolls the list away from the user — off.
          maintainVisibleContentPosition={NO_PIN}
        data={data}
        keyExtractor={(c) => c.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={
          !hydrated ? (
            <RowSkeletonList label="Loading chats" />
          ) : query ? (
            <Rise dy={6}>
              <Text variant="16/regular" color="textMuted" align="center" accessibilityLiveRegion="polite">
                No chats match “{query}”
              </Text>
            </Rise>
          ) : (
            <View style={styles.empty}>
              <Rise from={0.8} dy={0} duration={420}>
                <Float style={styles.emptyArt}>
                  <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    <Icon name="Outline_CardSearch" size={C.empty.art} color={colors.illustration} />
                  </View>
                </Float>
              </Rise>
              <Rise i={2} dy={10}>
              <Text variant="22/semiBold" align="center">
                No chats yet
              </Text>
              <Text variant="16/regular" color="textMeta" align="center" style={styles.emptyText}>
                Add a friend by email, or share your invite link.
              </Text>
              </Rise>
              <Rise i={4} dy={14} style={styles.emptyCta}>
                <GradientButton title="Add Friend" labelVariant="20/bold" onPress={() => router.push('/add-friend')} />
              </Rise>
              <Rise i={6} dy={0}>
                <Pressable accessibilityLabel="Share my invite link" onPress={() => void shareInvite()} style={styles.emptyLink}>
                  <Swap k={copied ? 'copied' : 'share'}>
                    <Text variant="16/semiBold" color="textHint">
                      {copied ? 'Invite link copied ✓' : 'Share my invite link'}
                    </Text>
                  </Swap>
                </Pressable>
              </Rise>
            </View>
          )
        }
      />

    </View>
  );
}

function Separator() {
  return <View style={styles.sep} />;
}

const styles = StyleSheet.create({
  empty: { marginHorizontal: metrics.frame.margin, alignItems: 'center', paddingTop: C.empty.top },
  emptyArt: { opacity: states.illustrationOpacity, marginBottom: C.empty.artGap },
  emptyText: { marginTop: C.empty.textGap },
  emptyCta: { alignSelf: 'stretch', marginTop: C.empty.ctaGap },
  emptyLink: { marginTop: C.empty.linkGap, padding: C.empty.linkPad },
  list: { paddingTop: C.listTop - C.band, paddingBottom: C.row.gap },
  sep: { height: C.row.gap },
});
