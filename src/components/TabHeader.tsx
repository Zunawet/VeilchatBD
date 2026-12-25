import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInRight, FadeOut, Keyframe } from 'react-native-reanimated';

import { HeaderBand } from '@/components/chats/HeaderBand';
import { Icon } from '@/components/icons/Icon';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useFrameInsets } from '@/hooks/useInsets';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { curves, motion } from '@/theme/motion';
import { layers, palette, radius, shadows, states, typography } from '@/theme/tokens';
import { ConnectionPill } from '@/components/ConnectionPill';
import { Rise, useTurn } from '@/motion/kit';

const C = metrics.chats;
type Mode = 'idle' | 'search' | 'add';

const popupIn = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: -motion.rowOffset }, { scale: motion.popupFrom }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }], easing: curves.outBack },
}).duration(motion.popup);
const popupOut = new Keyframe({
  0: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
  100: { opacity: 0, transform: [{ translateY: -motion.rowOffset }, { scale: motion.popupFrom }], easing: curves.in },
}).duration(motion.popup);

/**
 * Tab header shared by Chats / Groups / Profile / More (frames show the same band on all four):
 * logo · search · "+" (Add Friend / Create Group popup). Render as the first child of the screen root.
 */
export function TabHeader({ query = '', setQuery, searchLabel = 'Search' }: { query?: string; setQuery?: (q: string) => void; searchLabel?: string }) {
  const { colors } = useTheme();
  const { topShift } = useFrameInsets();
  const [mode, setModeState] = useState<Mode>('idle');
  const { search } = useLocalSearchParams<{ search?: string }>();
  const setMode = (m: Mode) => {
    // tabs without a list to filter open Search on the Chats tab instead (already in search mode)
    if (m === 'search' && !setQuery) {
      router.navigate({ pathname: '/chats', params: { search: '1' } });
      return;
    }
    setModeState(m);
  };
  // arriving from another tab's search icon: open search here (state adjusted during render, then the param is cleared)
  const [seenSearch, setSeenSearch] = useState<string | undefined>(undefined);
  if (search !== seenSearch) {
    setSeenSearch(search);
    if (search === '1' && setQuery) setModeState('search');
  }
  useEffect(() => {
    if (search === '1' && setQuery) router.setParams({ search: undefined });
  }, [search, setQuery]);
  const setQ = setQuery ?? (() => undefined);
  const plusTurn = useTurn(mode === 'add', 45);
  return (
    <>
      <HeaderBand>
        {mode === 'search' ? (
          <Animated.View key="search" entering={FadeInRight.duration(motion.popup)} exiting={FadeOut.duration(motion.popup / 2)} style={styles.searchRow}>
            <View style={[styles.searchBox, { backgroundColor: colors.searchBg }]}>
              <TextInput
                autoFocus
                value={query}
                onChangeText={setQ}
                placeholder="Search"
                placeholderTextColor={palette.neutral[900]}
                accessibilityLabel={searchLabel}
                style={[typography['16/regular'], styles.searchInput, { color: palette.neutral[900] }, query ? null : { opacity: states.placeholderOpacity }]}
              />
            </View>
            <Pressable
              accessibilityLabel="Close search"
              onPress={() => {
                setQ('');
                setMode('idle');
              }}
              style={styles.closeLg}>
              <View style={layoutStyles.cross}>
                <Icon name="Custom_Plus" color={palette.white} />
              </View>
            </Pressable>
          </Animated.View>
        ) : (
          <Animated.View key="title" entering={FadeIn.duration(motion.popup)} style={styles.titleRow}>
            <Rise dx={-8} dy={0} style={styles.logo} testID="wechat-wordmark">
              <View accessible accessibilityRole="header" accessibilityLabel="Veilchat" style={styles.logoRow}>
                <Icon name="Brand_LogoMark" size={30} original />
                <Text variant="20/bold" style={styles.logoText}>Veilchat</Text>
              </View>
            </Rise>
            <Pressable accessibilityLabel={searchLabel} onPress={() => setMode('search')} hitSlop={10} style={styles.search}>
              <Icon name="Outline_Magnifer" size={metrics.buttonMd.icon} color={palette.white} />
            </Pressable>
            <Pressable
              accessibilityLabel={mode === 'add' ? 'Close menu' : 'New chat or group'}
              accessibilityState={{ expanded: mode === 'add' }}
              onPress={() => setMode(mode === 'add' ? 'idle' : 'add')}
              hitSlop={10}
              style={mode === 'add' ? styles.closeSm : styles.plus}>
              <Animated.View style={plusTurn}>
                <Icon name="Custom_Plus" color={palette.white} />
              </Animated.View>
            </Pressable>
          </Animated.View>
        )}
      </HeaderBand>
      {mode === 'search' ? null : <ConnectionPill variant="band" top={C.headerCenter + topShift} />}

      {mode === 'add' ? (
        <View style={styles.layer} pointerEvents="box-none">
          {/* scrim starts below the header band so the header's own × (Close menu) stays tappable */}
          <Pressable accessibilityLabel="Dismiss menu" accessibilityRole="none" feedback="none" onPress={() => setMode('idle')} style={[styles.scrim, { top: C.band + topShift }]} />
          <Animated.View entering={popupIn} exiting={popupOut} style={[styles.popup, { backgroundColor: colors.popupBg }]} accessibilityRole="menu">
            <PopupItem
              icon="Outline_User"
              pressedIcon="Outline_UserPlus"
              label="Add Friend"
              onPress={() => {
                setMode('idle');
                router.push('/add-friend');
              }}
            />
            <PopupItem icon="Outline_UsersGroupTwoRounded" label="Create Group" onPress={() => {
                setMode('idle');
                router.push('/create-group');
              }}
            />
          </Animated.View>
        </View>
      ) : null}
    </>
  );
}

function PopupItem({
  icon,
  pressedIcon,
  label,
  onPress,
}: {
  icon: 'Outline_User' | 'Outline_UsersGroupTwoRounded';
  pressedIcon?: 'Outline_UserPlus';
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="menuitem"
      feedback="row"
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[styles.item, pressed ? { backgroundColor: colors.popupItemPressed } : null]}>
      <Icon name={pressed && pressedIcon ? pressedIcon : icon} size={metrics.buttonMd.icon} color={colors.textMuted} />
      <Text variant="18/regular" style={styles.itemLabel}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // above the list that follows the header in the screen (later siblings paint on top otherwise)
  layer: { ...StyleSheet.absoluteFill, zIndex: layers.popup, elevation: layers.popup },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  titleRow: { height: 0, justifyContent: 'center' },
  logo: { position: 'absolute', left: metrics.frame.margin, height: 32, top: -16, justifyContent: 'center' },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoText: { color: '#FFFFFF', letterSpacing: 0.2 },
  search: { position: 'absolute', left: C.searchLeft, top: -metrics.buttonMd.icon / 2 },
  plus: { position: 'absolute', left: C.plusLeft, top: -C.closeSm / 2 + (C.closeSm - metrics.chats.plusBox) / 2 },
  closeSm: {
    position: 'absolute',
    left: C.closeSmLeft,
    top: -C.closeSm / 2,
    width: C.closeSm,
    height: C.closeSm,
    borderRadius: radius.full,
    backgroundColor: palette.overlay.white20,
    boxShadow: shadows.s3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: { position: 'absolute', left: metrics.frame.margin, right: metrics.frame.margin, top: -C.search.closeSize / 2, flexDirection: 'row', alignItems: 'center' },
  searchBox: { flex: 1, height: C.search.height, borderRadius: radius.full, justifyContent: 'center', paddingHorizontal: C.search.padX },
  searchInput: { padding: 0, outlineWidth: 0 },
  closeLg: {
    marginLeft: C.search.gap,
    width: C.search.closeSize,
    height: C.search.closeSize,
    borderRadius: radius.full,
    backgroundColor: palette.overlay.white20,
    boxShadow: shadows.s3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  popup: {
    position: 'absolute',
    top: C.popup.top,
    left: C.popup.left,
    width: C.popup.width,
    padding: C.popup.pad,
    gap: C.popup.pad,
    borderRadius: radius.md,
    boxShadow: shadows.popup,
  },
  item: { height: C.popup.item, borderRadius: C.popup.itemRadius, flexDirection: 'row', alignItems: 'center', paddingHorizontal: C.popup.pad },
  itemLabel: { marginLeft: C.popup.iconGap },
});
