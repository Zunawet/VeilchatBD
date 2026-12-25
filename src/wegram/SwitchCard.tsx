/**
 * The two interface-switch buttons:
 *  - Veilchat Settings: "Switch to Veilgram" (Telegram-blue gradient card)
 *  - Veilgram Settings: "Switch to Veilchat" (grouped cell with the Veilchat mark)
 * Press = a gentle scale + the mark nudges toward the arrow. No opacity dimming on the gradient (that
 * flickered on Android), shadow lives on an outer wrapper so the rounded clip never cuts it.
 */
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/icons/Icon';
import { metrics } from '@/theme/metrics';
import { EASE, Rise } from '@/motion/kit';
import { WgIcon } from '@/wegram/Icon';
import { WgMark } from '@/wegram/Mark';
import { switchTo } from '@/wegram/mode';
import { F, useWg } from '@/wegram/theme';

function usePress() {
  const p = useSharedValue(0);
  const card = useAnimatedStyle(() => ({ transform: [{ scale: 1 - p.value * 0.03 }] }));
  const mark = useAnimatedStyle(() => ({ transform: [{ translateX: p.value * 3 }, { rotate: `${p.value * -8}deg` }] }));
  const arrow = useAnimatedStyle(() => ({ transform: [{ translateX: p.value * 4 }] }));
  const on = () => p.set(withTiming(1, { duration: 120, easing: EASE }));
  const off = () => p.set(withTiming(0, { duration: 220, easing: EASE }));
  return { card, mark, arrow, on, off };
}

function tick() {
  if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

export function SwitchToWegramCard() {
  const a = usePress();
  return (
    <Rise dy={8} style={styles.outer}>
      <Animated.View style={[styles.shadow, a.card]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Switch to Veilgram"
          accessibilityHint="Opens the Telegram-style interface with the same chats"
          onPressIn={a.on}
          onPressOut={a.off}
          onPress={() => {
            tick();
            switchTo('wegram');
          }}
          testID="switch-wegram"
          style={styles.clip}>
          <LinearGradient colors={['#30A9DD', '#208BD4']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
            <Animated.View style={[styles.mark, a.mark]}>
              <WgMark size={44} />
            </Animated.View>
            <View style={styles.text}>
              <Text style={styles.title}>Switch to Veilgram</Text>
              <Text style={styles.sub} numberOfLines={2}>
                Telegram-style look · same account and chats
              </Text>
            </View>
            <Animated.View style={a.arrow}>
              <Icon name="Outline_AltArrowRight" size={20} color="#FFFFFF" />
            </Animated.View>
          </LinearGradient>
        </Pressable>
      </Animated.View>
    </Rise>
  );
}

export function SwitchToWechatCard() {
  const c = useWg();
  const a = usePress();
  return (
    <Animated.View style={[styles.wgOuter, a.card]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Switch to Veilchat"
        accessibilityHint="Opens the classic Veilchat interface with the same chats"
        onPressIn={a.on}
        onPressOut={a.off}
        onPress={() => {
          tick();
          switchTo('wechat');
        }}
        testID="wg-switch-wechat"
        style={({ pressed }) => [styles.wgCell, { backgroundColor: pressed ? c.cellPressed : 'transparent' }]}>
        <Animated.View style={[styles.wgMark, { backgroundColor: c.scheme === 'dark' ? '#10263F' : '#E6F4FF' }, a.mark]}>
          <Icon name="Brand_LogoMark" size={28} original />
        </Animated.View>
        <View style={styles.text}>
          <Text style={[styles.wgTitle, { color: c.text }]}>Switch to Veilchat</Text>
          <Text style={[styles.wgSub, { color: c.textSecondary }]} numberOfLines={1}>
            Classic look · same account and chats
          </Text>
        </View>
        <Animated.View style={a.arrow}>
          <WgIcon name="chevronRight" size={16} color={c.scheme === 'dark' ? '#5A5A5E' : '#C4C4C7'} width={2.4} />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  outer: { marginHorizontal: metrics.frame.margin },
  shadow: { borderRadius: 16, boxShadow: '0px 6px 18px rgba(32,139,212,0.28)' },
  clip: { borderRadius: 16, overflow: 'hidden' },
  card: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14, gap: 12 },
  mark: { borderRadius: 24, borderWidth: 2, borderColor: 'rgba(255,255,255,0.85)' },
  text: { flex: 1 },
  title: { color: '#FFFFFF', fontFamily: F.semi, fontSize: 17, lineHeight: 22 },
  sub: { color: 'rgba(255,255,255,0.88)', fontFamily: F.regular, fontSize: 13, lineHeight: 17 },
  wgOuter: {},
  wgCell: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 16, paddingVertical: 9, gap: 10, minHeight: 62 },
  wgMark: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  wgTitle: { fontFamily: F.semi, fontSize: 17, lineHeight: 22 },
  wgSub: { fontFamily: F.regular, fontSize: 13, lineHeight: 17 },
});
