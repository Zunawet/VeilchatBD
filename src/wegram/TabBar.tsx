import type { BottomTabBarProps } from 'expo-router/tabs';
import { useMemo, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useWaitingElsewhere } from '@/accounts/actions';
import { useChats } from '@/store/chats';
import { useIdentity } from '@/store/identity';
import { WgIcon, type WgIconName } from '@/wegram/Icon';
import { useFocusPop, usePop } from '@/wegram/motion';
import { useWegram } from '@/wegram/store';
import { F, useWg } from '@/wegram/theme';
import { HAIR, Tap, WgAvatar } from '@/wegram/ui';
import { Presence, Swap } from '@/motion/kit';

const ITEMS: Record<string, { label: string; icon: WgIconName }> = {
  contacts: { label: 'Contacts', icon: 'tabContacts' },
  calls: { label: 'Calls', icon: 'tabCalls' },
  chats: { label: 'Chats', icon: 'tabChats' },
  settings: { label: 'Settings', icon: 'tabSettings' },
};

/** Figma tab bar: Contacts · Calls · Chats (unread badge) · Settings (own avatar). */
export function WgTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const c = useWg();
  const insets = useSafeAreaInsets();
  const chats = useChats((s) => s.chats);
  const archived = useWegram((s) => s.archived);
  const marked = useWegram((s) => s.markedUnread);
  const me = useIdentity((s) => s.identity);
  const elsewhere = useWaitingElsewhere();
  const unread = useMemo(
    () => chats.filter((ch) => !ch.muted && !archived.includes(ch.id) && (ch.unread > 0 || marked.includes(ch.id))).length,
    [chats, archived, marked],
  );
  const bottom = Math.max(insets.bottom, Platform.OS === 'web' ? 20 : 4);
  return (
    <View style={[styles.bar, { backgroundColor: c.bar, borderTopColor: c.barBorder, paddingBottom: bottom }]} accessibilityRole="tablist">
      {state.routes.map((route, index) => {
        const item = ITEMS[route.name];
        if (!item) return null;
        const focused = state.index === index;
        const color = focused ? c.accent : c.tabInactive;
        const onPress = () => {
          const ev = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !ev.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <Tap key={route.key} accessibilityRole="tab" accessibilityLabel={unread && route.name === 'chats' ? `Chats, ${unread} unread` : route.name === 'settings' && elsewhere ? `Settings, ${elsewhere} new messages in other accounts` : item.label} accessibilityState={{ selected: focused }} onPress={onPress} style={styles.item} testID={`wg-tab-${route.name}`}>
            <View style={styles.icon}>
              <PopIcon focused={focused}>
                {route.name === 'settings' && me ? (
                  <View style={[styles.avatarRing, { borderColor: focused ? c.accent : 'transparent' }]}>
                    <WgAvatar id={me.publicKey} name={me.displayName} size={24} uri={me.avatar} />
                  </View>
                ) : (
                  <WgIcon name={item.icon} size={28} color={color} width={focused ? 2 : 1.7} />
                )}
              </PopIcon>
              {route.name === 'settings' ? (
                <Presence show={elsewhere > 0} from={0.3} style={styles.dot}>
                  <View style={[styles.dotIn, { borderColor: c.bar }]} />
                </Presence>
              ) : null}
              {route.name === 'chats' && unread > 0 ? (
                <Animated.View entering={ZoomIn.duration(200)} exiting={ZoomOut.duration(150)} style={styles.badge}>
                  <BadgeRed n={unread} />
                </Animated.View>
              ) : null}
            </View>
            <Swap k={focused ? 'on' : 'off'} dy={focused ? 3 : 0}>
              <Text style={[styles.label, { color }]}>{item.label}</Text>
            </Swap>
          </Tap>
        );
      })}
    </View>
  );
}

function PopIcon({ focused, children }: { focused: boolean; children: ReactNode }) {
  const style = useFocusPop(focused);
  return <Animated.View style={style}>{children}</Animated.View>;
}

function BadgeRed({ n }: { n: number }) {
  const pop = usePop('tab', n);
  return (
    <Animated.View style={[styles.red, pop]}>
      <Text style={styles.redText}>{n > 99 ? '99+' : n}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: HAIR, paddingTop: 6 },
  item: { flex: 1, alignItems: 'center', gap: 1 },
  icon: { width: 34, height: 30, alignItems: 'center', justifyContent: 'center' },
  avatarRing: { borderWidth: 1.5, borderRadius: 15, padding: 1.5 },
  label: { fontFamily: F.medium, fontSize: 10, lineHeight: 12 },
  badge: { position: 'absolute', top: -3, left: 20 },
  dot: { position: 'absolute', top: 0, right: 1 },
  dotIn: { width: 11, height: 11, borderRadius: 6, borderWidth: 2, backgroundColor: '#FF3B30' },
  red: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, backgroundColor: '#FF3B30', alignItems: 'center', justifyContent: 'center' },
  redText: { color: '#FFFFFF', fontFamily: F.medium, fontSize: 12, lineHeight: 15 },
});
