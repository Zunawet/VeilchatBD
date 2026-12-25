/**
 * Hand-over between Veilchat and Veilgram (Settings → "Switch to Veilgram" / "Switch to Veilchat").
 * Saves the choice (the app reopens in it), shows the target mark for a moment, then opens the target
 * chat list. Layout is fixed from the first frame (no jump) and every animation is a shared value
 * (no layout `entering`, which flashed / started off-centre). Back is ignored while switching.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/icons/Icon';
import { EASE, EASE_IN_OUT } from '@/motion/kit';
import { useSettings, type AppMode } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { WgMark } from '@/wegram/Mark';
import { switchDone } from '@/wegram/mode';
import { F } from '@/wegram/theme';

const HOLD_MS = 950;

export default function SwitchScreen() {
  const { to } = useLocalSearchParams<{ to?: string }>();
  const mode: AppMode = to === 'wechat' ? 'wechat' : 'wegram';
  const { scheme } = useTheme();
  const dark = scheme === 'dark';
  const wg = mode === 'wegram';

  const mark = useSharedValue(0);
  const text = useSharedValue(0);
  const bar = useSharedValue(0);
  const out = useSharedValue(1);
  const [barW, setBarW] = useState(120);

  useEffect(() => {
    mark.set(withTiming(1, { duration: 420, easing: EASE }));
    text.set(withDelay(120, withTiming(1, { duration: 380, easing: EASE })));
    bar.set(withDelay(100, withTiming(1, { duration: HOLD_MS - 160, easing: EASE_IN_OUT })));
    out.set(withDelay(HOLD_MS - 150, withTiming(0, { duration: 150 })));
  }, [mark, text, bar, out]);

  useEffect(() => {
    useSettings.getState().setAppMode(mode);
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    const t = setTimeout(() => {
      router.replace(mode === 'wegram' ? '/wegram/chats' : '/chats');
      switchDone();
    }, HOLD_MS);
    return () => {
      clearTimeout(t);
      sub.remove();
    };
  }, [mode]);

  const markStyle = useAnimatedStyle(() => ({
    opacity: mark.value * out.value,
    transform: [{ translateX: wg ? (1 - mark.value) * -14 : 0 }, { translateY: (1 - mark.value) * (wg ? 10 : 6) }, { rotate: wg ? `${(1 - mark.value) * -8}deg` : '0deg' }, { scale: 0.9 + 0.1 * mark.value }],
  }));
  const textStyle = useAnimatedStyle(() => ({ opacity: text.value * out.value, transform: [{ translateY: (1 - text.value) * 8 }] }));
  const barStyle = useAnimatedStyle(() => ({ opacity: out.value, transform: [{ translateX: (bar.value - 1) * barW }] }));

  const bg = wg ? (dark ? '#000000' : '#FFFFFF') : dark ? '#292929' : '#FFFFFF';
  const title = wg ? 'Veilgram' : 'Veilchat';
  const sub = wg ? 'Same chats. Telegram-style look.' : 'Welcome back to the classic look.';
  return (
    <View style={[styles.root, { backgroundColor: bg }]} accessibilityLiveRegion="polite" accessibilityLabel={`Switching to ${title}`} testID="switch-screen">
      <View style={styles.center}>
        <Animated.View style={[styles.mark, markStyle]}>{wg ? <WgMark size={96} /> : <Icon name="Brand_LogoMark" size={104} original />}</Animated.View>
        <Animated.View style={[styles.text, textStyle]}>
          <Text style={[styles.title, { color: wg ? (dark ? '#FFFFFF' : '#000000') : dark ? '#FFFFFF' : '#0F4888' }]}>{title}</Text>
          <Text style={[styles.sub, { color: dark ? '#8E8E93' : '#6D6D72' }]}>{sub}</Text>
        </Animated.View>
        <View onLayout={(e) => setBarW(e.nativeEvent.layout.width)} style={[styles.bar, { backgroundColor: dark ? '#2C2C2E' : '#E5E5EA' }]}>
          <Animated.View style={[styles.barFill, { backgroundColor: wg ? '#2AABEE' : '#1565C0' }, barStyle]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', width: 280 },
  mark: { width: 104, height: 104, alignItems: 'center', justifyContent: 'center' },
  text: { alignItems: 'center', gap: 6, marginTop: 22, height: 62 },
  title: { fontFamily: F.bold, fontSize: 30, lineHeight: 36, letterSpacing: 0.3 },
  sub: { fontFamily: F.regular, fontSize: 15, lineHeight: 20 },
  bar: { width: 120, height: 3, borderRadius: 2, overflow: 'hidden', marginTop: 22 },
  barFill: { width: '100%', height: 3, borderRadius: 2 },
});
