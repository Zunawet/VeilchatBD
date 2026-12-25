import type { BottomTabBarProps } from 'expo-router/tabs';

import { useWaitingElsewhere } from '@/accounts/actions';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';

import { Icon, type IconName } from '@/components/icons/Icon';
import { Gradient } from '@/components/ui/Gradient';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { Presence, Swap } from '@/motion/kit';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { springs } from '@/theme/motion';
import { gradients, shadows } from '@/theme/tokens';

const BOUNCE = 1.18;

const N = metrics.navbar;

const ITEMS: Record<string, { label: string; active: IconName; inactive: IconName }> = {
  chats: { label: 'Chats', active: 'Bold_ChatRoundDots', inactive: 'Outline_ChatRoundDots' },
  groups: { label: 'Groups', active: 'Bold_UsersGroupTwoRounded', inactive: 'Outline_UsersGroupTwoRounded' },
  profile: { label: 'Profile', active: 'Bold_UserCircle', inactive: 'Outline_UserCircle' },
  more: { label: 'More', active: 'Outline_HamburgerMenu', inactive: 'Outline_HamburgerMenu' },
};

/** Navbar_18 — 4 equal columns, active item on a 76×70 Gradient Light Blue "Shape" that springs between tabs. */
export function Navbar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors } = useTheme();
  const elsewhere = useWaitingElsewhere();
  const [width, setWidth] = useState(0);
  const tabs = state.routes.filter((r) => ITEMS[r.name]);
  const col = tabs.length ? width / tabs.length : 0;
  const x = useSharedValue(0);
  const ready = width > 0;

  useEffect(() => {
    if (!ready) return;
    const target = state.index * col + (col - N.itemWidth) / 2;
    x.set(x.get() === 0 ? target : withSpring(target, springs.tab));
  }, [state.index, col, ready, x]);
  const shapeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View style={[styles.bar, { backgroundColor: colors.surface }]} accessibilityRole="tablist" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {ready ? (
        <Animated.View style={[styles.shapeTrack, shapeStyle]} pointerEvents="none">
          <Gradient style={styles.shape} />
        </Animated.View>
      ) : null}
      {state.routes.map((route, index) => {
        const item = ITEMS[route.name];
        if (!item) return null;
        const focused = state.index === index;
        return (
          <Pressable
            key={route.key}
            feedback="chip"
            haptic
            accessibilityRole="tab"
            accessibilityLabel={route.name === 'profile' && elsewhere ? `${item.label}, ${elsewhere} new messages in other accounts` : item.label}
            accessibilityState={{ selected: focused }}
            onPress={() => {
              const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !e.defaultPrevented) navigateToTab(route.key);
            }}
            style={styles.col}>
            <View>
              <TabIcon focused={focused} item={item} />
              {route.name === 'profile' ? (
                <Presence show={elsewhere > 0} from={0.3} style={styles.dot}>
                  <View style={[styles.dotIn, { backgroundColor: colors.badgeBg, borderColor: focused ? colors.onPrimary : colors.surface }]} />
                </Presence>
              ) : null}
            </View>
            <Swap k={focused ? 'on' : 'off'} dy={focused ? 4 : -2}>
              <Text variant="12/medium" color={focused ? 'onPrimary' : 'textMuted'} style={styles.label}>
                {item.label}
              </Text>
            </Swap>
          </Pressable>
        );
      })}
    </View>
  );
}

function TabIcon({ focused, item }: { focused: boolean; item: { active: IconName; inactive: IconName } }) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);
  useEffect(() => {
    if (focused) scale.set(withSequence(withSpring(BOUNCE, springs.press), withSpring(1, springs.pop)));
  }, [focused, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={[styles.icon, style]}>
      <Icon name={focused ? item.active : item.inactive} size={N.icon} color={focused ? colors.onPrimary : colors.textMuted} secondaryColor={gradients.lightBlue.colors[0]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: N.height,
    borderTopLeftRadius: N.radius,
    borderTopRightRadius: N.radius,
    flexDirection: 'row',
    boxShadow: shadows.navbar,
  },
  col: { flex: 1, alignItems: 'center', paddingTop: N.padTop },
  shapeTrack: { position: 'absolute', left: 0, top: N.padTop },
  shape: {
    boxShadow: '0px 8px 18px rgba(3, 169, 244, 0.38)',
    width: N.itemWidth,
    height: N.itemHeight,
    borderRadius: N.itemRadius,
  },
  icon: { marginTop: N.iconTop, height: N.icon, justifyContent: 'center' },
  label: { marginTop: N.labelGap },
  dot: { position: 'absolute', top: N.iconTop - 2, right: -4 },
  dotIn: { width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
});
