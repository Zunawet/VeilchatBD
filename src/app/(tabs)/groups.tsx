import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SwipeableChatRow } from '@/components/chats/SwipeableChatRow';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { TabHeader } from '@/components/TabHeader';
import { Icon } from '@/components/icons/Icon';
import { GradientButton } from '@/components/ui/Buttons';
import { Text } from '@/components/ui/Text';
import { useChats, type ChatPreview } from '@/store/chats';
import { useIdentity } from '@/store/identity';
import { useTheme } from '@/theme/ThemeProvider';
import { Rise } from '@/motion/kit';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { states } from '@/theme/tokens';
import { ListRowEnter } from '@/components/motion/LayoutSafeEnter';
import { NO_PIN } from '@/theme/lists';
import { RowSkeletonList } from '@/components/motion/Skeleton';
import { Float } from '@/components/motion/Float';
import { useChatsHydrated } from '@/hooks/useHydrated';

const C = metrics.chats;
const STAGGER_WINDOW = motion.stagger * motion.staggerMax + motion.screen;

/** Frame: Groups_7 (light) / Groups_18 (dark). */
export default function GroupsScreen() {
  const refresh = usePullRefresh();
  const { colors } = useTheme();
  const hydrated = useChatsHydrated();
  const all = useChats((s) => s.chats);
  const me = useIdentity((s) => s.identity?.publicKey);
  const [query, setQuery] = useState('');
  const stagger = useRef(true);
  useEffect(() => {
    const t = setTimeout(() => (stagger.current = false), STAGGER_WINDOW);
    return () => clearTimeout(t);
  }, []);

  const data = useMemo(() => {
    const q = query.trim().toLowerCase();
    const groups = all.filter((c) => c.kind === 'group');
    return q ? groups.filter((g) => g.name.toLowerCase().includes(q) || (g.last?.text ?? '').toLowerCase().includes(q)) : groups.filter((g) => !g.hidden);
  }, [all, query]);

  const open = useCallback((id: string) => router.push({ pathname: '/chat/[id]', params: { id } }), []);
  const renderItem = useCallback(
    ({ item, index }: { item: ChatPreview; index: number }) =>
      stagger.current && index < motion.staggerMax ? (
        <ListRowEnter index={index}>
          <SwipeableChatRow chat={item} onPress={open} me={me} />
        </ListRowEnter>
      ) : (
        <SwipeableChatRow chat={item} onPress={open} me={me} />
      ),
    [open, me],
  );

  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <TabHeader query={query} setQuery={setQuery} searchLabel="Search groups" />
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
            <RowSkeletonList label="Loading groups" />
          ) : query ? (
            <Rise dy={6}>
              <Text variant="16/regular" color="textMuted" align="center" accessibilityLiveRegion="polite">
                No groups match “{query}”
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
                No groups yet
              </Text>
              <Text variant="16/regular" color="textMeta" align="center" style={styles.emptyText}>
                Create a group with up to 50 friends. Every message is encrypted for each member.
              </Text>
              </Rise>
              <Rise i={4} dy={14} style={styles.emptyCta}>
                <GradientButton title="Create Group" labelVariant="20/bold" onPress={() => router.push('/create-group')} />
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
  list: { paddingTop: C.listTop - C.band, paddingBottom: C.row.gap },
  sep: { height: metrics.groups.rowGap },
  empty: { marginHorizontal: metrics.frame.margin, alignItems: 'center', paddingTop: C.empty.top },
  emptyArt: { opacity: states.illustrationOpacity, marginBottom: C.empty.artGap },
  emptyText: { marginTop: C.empty.textGap },
  emptyCta: { alignSelf: 'stretch', marginTop: C.empty.ctaGap },
});
