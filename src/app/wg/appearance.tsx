/** Figma "Telegram Apperance": live chat preview, colour theme cards, accent colours, text size. */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';

import { useSettings } from '@/store/settings';
import { WgIcon } from '@/wegram/Icon';
import { EASE_OUT, useThemeFade } from '@/wegram/motion';
import { useWegram, type WgAccent } from '@/wegram/store';
import { F, TEXT_SIZES, TILE, WG_ACCENTS, useWg } from '@/wegram/theme';
import { HAIR, NavBar, Row, Screen, Section, Tap } from '@/wegram/ui';
import { WgWallpaper } from '@/wegram/Wallpaper';

const THEMES = [
  { key: 'system', label: 'System', light: true, dark: true },
  { key: 'light', label: 'Day', light: true, dark: false },
  { key: 'dark', label: 'Night', light: false, dark: true },
] as const;

export default function WegramAppearance() {
  const c = useWg();
  const override = useSettings((s) => s.themeOverride);
  const setOverride = useSettings((s) => s.setThemeOverride);
  const animations = useSettings((s) => s.animations);
  const setPref = useSettings((s) => s.set);
  const accent = useWegram((s) => s.accent);
  const setAccent = useWegram((s) => s.setAccent);
  const textSize = useWegram((s) => s.textSize);
  const setTextSize = useWegram((s) => s.setTextSize);
  const current = override ?? 'system';
  const fs = TEXT_SIZES[textSize] ?? 17;
  const fade = useThemeFade();
  // theme change: veil in the old background colour fades out over the re-themed screen
  const setTheme = (v: 'light' | 'dark' | null) => {
    if (v === override) return;
    fade.start(c.bg);
    setOverride(v);
  };
  // text size: knob + filled track glide between stops
  const [trackW, setTrackW] = useState(0);
  const pos = useSharedValue(textSize / (TEXT_SIZES.length - 1));
  useEffect(() => {
    pos.set(withTiming(textSize / (TEXT_SIZES.length - 1), { duration: 220, easing: EASE_OUT }));
  }, [textSize, pos]);
  const knobStyle = useAnimatedStyle(() => ({ transform: [{ translateX: pos.value * trackW - 13 }] }));
  const fillStyle = useAnimatedStyle(() => ({ width: pos.value * trackW }));

  return (
    <Screen>
      <NavBar title="Appearance" left={{ icon: 'back', label: 'Back', onPress: () => router.back() }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Section i={0} header="Color theme">
          <View style={styles.preview}>
            <WgWallpaper dark={c.scheme === 'dark'} />
            <View style={[styles.bubble, styles.in, { backgroundColor: c.inBubble }]}>
              <View style={[styles.quote, { borderLeftColor: c.accent }]}>
                <Text style={[styles.quoteName, { color: c.accent }]}>Bob Harris</Text>
                <Text style={[styles.quoteText, { color: c.inText }]}>Good morning! 👋</Text>
              </View>
              <Text style={{ color: c.inText, fontFamily: F.regular, fontSize: fs, lineHeight: fs * 1.3 }}>Do you know what time it is?</Text>
            </View>
            <View style={[styles.bubble, styles.out, { backgroundColor: c.outBubble }]}>
              <Text style={{ color: c.outText, fontFamily: F.regular, fontSize: fs, lineHeight: fs * 1.3 }}>It’s morning in Tokyo 😎</Text>
            </View>
          </View>
          <View style={[styles.themes, { borderTopColor: c.sep }]}>
            {THEMES.map((t) => {
              const on = current === t.key;
              return (
                <Tap key={t.key} accessibilityRole="radio" accessibilityLabel={`${t.label} theme`} accessibilityState={{ selected: on }} onPress={() => setTheme(t.key === 'system' ? null : t.key)} style={styles.themeItem}>
                  <View style={[styles.themeCard, { borderColor: on ? c.accent : c.sep, borderWidth: on ? 2 : HAIR }]}>
                    {t.light ? <View style={[styles.half, { backgroundColor: '#FFFFFF' }, t.dark ? styles.leftHalf : styles.fullHalf]}><View style={[styles.mini, { backgroundColor: '#E1FFC7', alignSelf: 'flex-end' }]} /><View style={[styles.mini, { backgroundColor: '#E9E9EB' }]} /></View> : null}
                    {t.dark ? <View style={[styles.half, { backgroundColor: '#1C1C1D' }, t.light ? styles.rightHalf : styles.fullHalf]}><View style={[styles.mini, { backgroundColor: '#313131', alignSelf: 'flex-end' }]} /><View style={[styles.mini, { backgroundColor: '#262628' }]} /></View> : null}
                  </View>
                  <Text style={[styles.themeLabel, { color: on ? c.accent : c.text, fontFamily: on ? F.semi : F.regular }]}>{t.label}</Text>
                </Tap>
              );
            })}
          </View>
          <View style={styles.accents} accessibilityRole="radiogroup">
            {(Object.keys(WG_ACCENTS) as WgAccent[]).map((k) => {
              const col = c.scheme === 'dark' ? WG_ACCENTS[k].dark : WG_ACCENTS[k].light;
              const on = accent === k;
              return (
                <Tap key={k} accessibilityRole="radio" accessibilityLabel={`${WG_ACCENTS[k].label} accent`} accessibilityState={{ selected: on }} onPress={() => setAccent(k)} style={[styles.accentRing, { borderColor: on ? col : 'transparent' }]}>
                  <View style={[styles.accentDot, { backgroundColor: col }]}>{on ? <Animated.View entering={ZoomIn.duration(180)}><WgIcon name="check" size={16} color="#FFFFFF" width={3} /></Animated.View> : null}</View>
                </Tap>
              );
            })}
          </View>
        </Section>

        <Section i={1} header="Text size">
          <View style={styles.sizeRow}>
            <Text style={[styles.sizeA, { color: c.text, fontSize: 13 }]}>A</Text>
            <View style={styles.track} onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}>
              <View style={[styles.line, { backgroundColor: c.sep }]} />
              <Animated.View style={[styles.lineOn, { backgroundColor: c.accent }, fillStyle]} />
              {TEXT_SIZES.map((_, i) => (
                <Tap key={i} accessibilityRole="radio" accessibilityLabel={`Text size ${i + 1} of ${TEXT_SIZES.length}`} accessibilityState={{ selected: textSize === i }} onPress={() => setTextSize(i)} hitSlop={10} style={[styles.stop, { left: `${(i / (TEXT_SIZES.length - 1)) * 100}%` }]}>
                  <View style={[styles.tick, { backgroundColor: i < textSize ? c.accent : c.sep }]} />
                </Tap>
              ))}
              {trackW ? <Animated.View pointerEvents="none" style={[styles.knob, styles.knobAbs, { backgroundColor: '#FFFFFF' }, knobStyle]} /> : null}
            </View>
            <Text style={[styles.sizeA, { color: c.text, fontSize: 22 }]}>A</Text>
          </View>
        </Section>

        <Section i={2} header="Night mode" footer="System follows your phone’s light / dark setting.">
          <Row label="Follow System" toggle={{ value: override === null, onChange: (v) => setTheme(v ? null : c.scheme) }} last />
        </Section>
        <Section i={3} header="Motion" footer="Smooth transitions and small animations. They stay on even if your phone’s animations are off.">
          <Row label="Animations" tile={{ name: 'bolt', color: TILE.orange }} toggle={{ value: animations, onChange: (v) => setPref('animations', v) }} onPress={() => setPref('animations', !animations)} last testID="wg-animations" />
        </Section>
      </ScrollView>
      {fade.node}
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { height: 170, justifyContent: 'center', paddingHorizontal: 12, gap: 8, overflow: 'hidden' },
  bubble: { maxWidth: '78%', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6 },
  in: { alignSelf: 'flex-start', borderBottomLeftRadius: 4 },
  out: { alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  quote: { borderLeftWidth: 2, paddingLeft: 6, marginBottom: 3 },
  quoteName: { fontFamily: F.semi, fontSize: 13 },
  quoteText: { fontFamily: F.regular, fontSize: 13 },
  themes: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 14, borderTopWidth: HAIR },
  themeItem: { alignItems: 'center', gap: 6 },
  themeCard: { width: 92, height: 64, borderRadius: 12, overflow: 'hidden', flexDirection: 'row' },
  half: { padding: 8, gap: 6, justifyContent: 'center' },
  fullHalf: { flex: 1 },
  leftHalf: { flex: 1 },
  rightHalf: { flex: 1 },
  mini: { height: 10, width: '75%', borderRadius: 5 },
  themeLabel: { fontSize: 13 },
  accents: { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: 12, paddingBottom: 16 },
  accentRing: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  accentDot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  sizeRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 54, gap: 14 },
  sizeA: { fontFamily: F.regular },
  track: { flex: 1, height: 30, justifyContent: 'center' },
  line: { position: 'absolute', left: 0, right: 0, height: 2, borderRadius: 1 },
  lineOn: { position: 'absolute', left: 0, height: 2, borderRadius: 1 },
  stop: { position: 'absolute', width: 28, height: 28, marginLeft: -14, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 6, height: 6, borderRadius: 3 },
  knob: { width: 26, height: 26, borderRadius: 13, boxShadow: '0px 2px 6px rgba(0,0,0,0.25)' },
  knobAbs: { position: 'absolute', left: 0 },
});
