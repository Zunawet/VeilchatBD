import { FlashList } from '@shopify/flash-list';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Modal, StyleSheet, TextInput, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { Flag } from '@/components/auth/Flag';
import { Icon } from '@/components/icons/Icon';
import { WebFrame } from '@/components/WebFrame';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { COUNTRIES, type Country } from '@/data/countries';
import { useFrameInsets } from '@/hooks/useInsets';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { motion, springs } from '@/theme/motion';
import { radius, typography } from '@/theme/tokens';
import { ListRowEnter } from '@/components/motion/LayoutSafeEnter';
import { NO_PIN } from '@/theme/lists';

const C = metrics.countryPicker;
const F = metrics.addFriend.field;
const OFFSCREEN: number = metrics.frame.height;

type Props = {
  visible: boolean;
  selected: Country;
  onSelect: (c: Country) => void;
  onClose: () => void;
};

/** Bottom sheet country list with search (name, ISO code or dialling code). */
export function CountryPicker({ visible, selected, onSelect, onClose }: Props) {
  const { colors } = useTheme();
  const { topShift } = useFrameInsets();
  const [mounted, setMounted] = useState(visible);
  const [query, setQuery] = useState('');
  // reset when the sheet opens (state adjusted during render, not in an effect)
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setMounted(true);
      setQuery('');
    }
  }
  const y = useSharedValue(OFFSCREEN);
  const scrim = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      y.set(withSpring(0, springs.sheet));
      scrim.set(withTiming(1, { duration: motion.scrim }));
      AccessibilityInfo.announceForAccessibility('Select your country');
      return;
    }
    y.set(
      withTiming(OFFSCREEN, {
        duration: motion.sheet,
        easing: Easing.in(Easing.cubic),
      }),
    );
    scrim.set(withTiming(0, { duration: motion.sheet }));
    const t = setTimeout(() => setMounted(false), motion.sheet);
    return () => clearTimeout(t);
  }, [visible, y, scrim]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }],
  }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrim.value }));

  const list = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\+/, '');
    if (!q) return COUNTRIES;
    return COUNTRIES.filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase() === q || c.dial.startsWith(q));
  }, [query]);

  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }, scrimStyle]}>
        <Pressable accessibilityLabel="Close country list" feedback="none" onPress={onClose} style={layoutStyles.fill} />
      </Animated.View>
      <WebFrame overlay backdrop={false}>
        <Animated.View style={[styles.sheet, { top: C.sheetTop + topShift, backgroundColor: colors.sheetBg }, sheetStyle]}>
          <View style={[styles.grabber, { backgroundColor: colors.fieldBorder }]} />
          <Text variant="22/semiBold" align="center" accessibilityRole="header" style={styles.title}>
            Select Country
          </Text>
          <View style={[styles.search, { borderColor: colors.fieldBorder }]}>
            <Icon name="Outline_Magnifer" size={metrics.buttonMd.icon} color={colors.icon} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search country or code"
              placeholderTextColor={colors.fieldPlaceholder}
              accessibilityLabel="Search country"
              autoCorrect={false}
              style={[typography['16/regular'], styles.searchInput, { color: colors.fieldText }]}
            />
          </View>
          <FlashList
          // FlashList v2 keeps the visible rows pinned when data changes (on by default). For these lists that
          // means a chat moving to the top (every new message) scrolls the list away from the user — off.
          maintainVisibleContentPosition={NO_PIN}
            data={list}
            keyExtractor={(c) => c.code}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.listPad}
            renderItem={({ item, index }) => (
              <ListRowEnter index={index} duration={motion.sheet}>
                <Pressable
                  feedback="row"
                  accessibilityLabel={`${item.name}, plus ${item.dial}`}
                  accessibilityState={{ selected: item.code === selected.code }}
                  onPress={() => onSelect(item)}
                  style={styles.row}>
                  <Flag country={item} />
                  <Text variant="16/semiBold" numberOfLines={1} style={styles.name}>
                    {item.name}
                  </Text>
                  <Text variant="16/regular" color="textMeta">{`+${item.dial}`}</Text>
                  <View style={styles.check}>{item.code === selected.code ? <Icon name="Outline_CheckCircle" size={metrics.buttonMd.icon} color={colors.accent} /> : null}</View>
                </Pressable>
              </ListRowEnter>
            )}
          />
        </Animated.View>
      </WebFrame>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    overflow: 'hidden',
  },
  grabber: {
    alignSelf: 'center',
    marginTop: C.grabber.top,
    width: C.grabber.width,
    height: C.grabber.height,
    borderRadius: radius.full,
  },
  title: { marginTop: C.titleTop - C.grabber.top - C.grabber.height },
  search: {
    marginTop: C.searchTop,
    marginHorizontal: metrics.frame.margin,
    height: F.height,
    borderWidth: F.border,
    borderRadius: F.radius,
    paddingHorizontal: F.padX,
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    marginLeft: F.chevronGap,
    padding: 0,
    outlineWidth: 0,
  },
  listPad: { paddingTop: C.searchTop, paddingBottom: C.listBottom },
  row: {
    height: C.rowHeight,
    marginHorizontal: metrics.frame.margin,
    flexDirection: 'row',
    alignItems: 'center',
  },
  name: { flex: 1, marginLeft: F.codeGap, marginRight: F.chevronGap },
  check: { width: metrics.buttonMd.icon, marginLeft: F.chevronGap },
});
