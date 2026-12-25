/**
 * Update pop-up: after every app update (and on first run) — what's new in this version plus the
 * Terms & Conditions, with Accept and Deny. Accept stores the version and never asks again for it.
 * Deny keeps the app locked behind a short explanation (Review again / Close app); the pop-up returns
 * on the next launch until the terms are accepted.
 */
import Constants from 'expo-constants';
import { usePathname } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CHANGELOG, notesFor } from '@/data/changelog';
import { TERMS } from '@/data/legal';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { WgIcon } from '@/wegram/Icon';
import { F } from '@/wegram/theme';

const VERSION = Constants.expoConfig?.version ?? CHANGELOG[0]?.version ?? '';

type Pal = { scrim: string; card: string; text: string; sub: string; line: string; accent: string; onAccent: string; soft: string; termsBg: string };
export function palette(mode: 'wechat' | 'wegram', dark: boolean): Pal {
  const accent = mode === 'wegram' ? (dark ? '#35AADB' : '#007AFF') : dark ? '#4A8FE0' : '#1565C0';
  return dark
    ? { scrim: 'rgba(0,0,0,0.62)', card: mode === 'wegram' ? '#1C1C1E' : '#16202B', text: '#FFFFFF', sub: 'rgba(235,235,245,0.62)', line: 'rgba(255,255,255,0.1)', accent, onAccent: '#FFFFFF', soft: 'rgba(255,255,255,0.08)', termsBg: 'rgba(255,255,255,0.05)' }
    : { scrim: 'rgba(0,0,0,0.42)', card: '#FFFFFF', text: '#111418', sub: '#6B7280', line: 'rgba(0,0,0,0.08)', accent, onAccent: '#FFFFFF', soft: 'rgba(0,0,0,0.05)', termsBg: '#F4F6F9' };
}

export function UpdateGate() {
  const accepted = useSettings((s) => s.acceptedVersion);
  const setAccepted = useSettings((s) => s.setAcceptedVersion);
  const mode = useSettings((s) => s.appMode);
  const { scheme } = useTheme();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const [hydrated, setHydrated] = useState(() => useSettings.persist.hasHydrated());
  const [denied, setDenied] = useState(false);
  const [showTerms, setShowTerms] = useState(true);
  const pal = palette(mode, scheme === 'dark');
  const notes = useMemo(() => notesFor(VERSION, accepted), [accepted]);

  useEffect(() => {
    if (hydrated) return;
    return useSettings.persist.onFinishHydration(() => setHydrated(true));
  }, [hydrated]);

  // wait for the launch splash to finish; never block the splash itself
  const onSplash = pathname === '/' || pathname === '/loading';
  const open = hydrated && !!VERSION && accepted !== VERSION && !onSplash;

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [open]);

  if (!open) return null;

  return (
    <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(180)} style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: pal.scrim, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
      {denied ? (
        <Animated.View key="denied" entering={FadeInDown.duration(240)} style={[styles.card, styles.deniedCard, { backgroundColor: pal.card }]}>
          <View style={[styles.badge, { backgroundColor: pal.soft }]}>
            <WgIcon name="lock" size={30} color={pal.accent} width={1.8} />
          </View>
          <Text style={[styles.title, { color: pal.text, fontFamily: F.semi, textAlign: 'center' }]}>Terms not accepted</Text>
          <Text style={[styles.body, { color: pal.sub, fontFamily: F.regular, textAlign: 'center' }]}>Veilchat can only be used after you accept the Terms & Conditions. Your chats stay safe on this phone — nothing is deleted.</Text>
          <View style={styles.btnRow}>
            {Platform.OS === 'android' ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Close app" onPress={() => BackHandler.exitApp()} style={({ pressed }) => [styles.btn, styles.btnGhost, { borderColor: pal.line, opacity: pressed ? 0.7 : 1 }]}>
                <Text style={[styles.btnText, { color: pal.text, fontFamily: F.medium }]}>Close app</Text>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel="Review again" onPress={() => setDenied(false)} style={({ pressed }) => [styles.btn, { backgroundColor: pal.accent, opacity: pressed ? 0.85 : 1 }]}>
              <Text style={[styles.btnText, { color: pal.onAccent, fontFamily: F.medium }]}>Review again</Text>
            </Pressable>
          </View>
        </Animated.View>
      ) : (
        <Animated.View key="notes" entering={FadeInDown.duration(260)} style={[styles.card, { backgroundColor: pal.card }]}>
          <View style={styles.head}>
            <View style={[styles.badge, { backgroundColor: pal.soft }]}>
              <WgIcon name="bolt" size={28} color={pal.accent} width={1.8} />
            </View>
            <Text style={[styles.title, { color: pal.text, fontFamily: F.semi }]}>What’s new in Veilchat {VERSION}</Text>
            <Text style={[styles.sub, { color: pal.sub, fontFamily: F.regular }]}>Please read the update notes and accept the Terms & Conditions to continue.</Text>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollIn} showsVerticalScrollIndicator>
            {notes.map((r) => (
              <View key={r.version} style={styles.release}>
                <Text style={[styles.relTitle, { color: pal.text, fontFamily: F.semi }]}>
                  {r.title} <Text style={{ color: pal.sub, fontFamily: F.regular }}>· {r.version}</Text>
                </Text>
                {r.items.map((it, i) => (
                  <View key={i} style={styles.item}>
                    <View style={[styles.dot, { backgroundColor: pal.accent }]} />
                    <Text style={[styles.itemText, { color: pal.text, fontFamily: F.regular }]}>{it}</Text>
                  </View>
                ))}
              </View>
            ))}

            <View style={[styles.sep, { backgroundColor: pal.line }]} />
            <Pressable accessibilityRole="button" accessibilityLabel={showTerms ? 'Hide Terms and Conditions' : 'Show Terms and Conditions'} onPress={() => setShowTerms((v) => !v)} style={styles.termsHead}>
              <Text style={[styles.relTitle, { color: pal.text, fontFamily: F.semi, marginBottom: 0 }]}>Terms & Conditions</Text>
              <WgIcon name={showTerms ? 'chevronDown' : 'chevronRight'} size={18} color={pal.sub} width={2} />
            </Pressable>
            {showTerms ? (
              <Animated.View entering={FadeIn.duration(200)} style={[styles.terms, { backgroundColor: pal.termsBg }]}>
                {TERMS.map((line, i) =>
                  line.startsWith('## ') ? (
                    <Text key={i} style={[styles.termsH, { color: pal.text, fontFamily: F.semi }]}>
                      {line.slice(3)}
                    </Text>
                  ) : (
                    <Text key={i} style={[styles.termsP, { color: pal.sub, fontFamily: F.regular }]}>
                      {line}
                    </Text>
                  ),
                )}
              </Animated.View>
            ) : (
              <Text style={[styles.termsHint, { color: pal.sub, fontFamily: F.regular }]}>Tap to read. Updated for calls: direct connections, Google STUN and the background connection.</Text>
            )}
          </ScrollView>

          <Text style={[styles.agree, { color: pal.sub, fontFamily: F.regular }]}>By tapping Accept you agree to the Terms & Conditions.</Text>
          <View style={styles.btnRow}>
            <Pressable accessibilityRole="button" accessibilityLabel="Deny" onPress={() => setDenied(true)} style={({ pressed }) => [styles.btn, styles.btnGhost, { borderColor: pal.line, opacity: pressed ? 0.7 : 1 }]}>
              <Text style={[styles.btnText, { color: pal.text, fontFamily: F.medium }]}>Deny</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Accept" onPress={() => setAccepted(VERSION)} style={({ pressed }) => [styles.btn, { backgroundColor: pal.accent, opacity: pressed ? 0.85 : 1 }]}>
              <Text style={[styles.btnText, { color: pal.onAccent, fontFamily: F.medium }]}>Accept</Text>
            </Pressable>
          </View>
        </Animated.View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 900, elevation: 900, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  card: { width: '100%', maxWidth: 440, maxHeight: '100%', borderRadius: 22, paddingTop: 22, paddingBottom: 16, paddingHorizontal: 18, flexShrink: 1 },
  deniedCard: { alignItems: 'center', paddingTop: 28, paddingBottom: 18 },
  head: { alignItems: 'center', marginBottom: 12 },
  badge: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  title: { fontSize: 20, lineHeight: 26, textAlign: 'center' },
  sub: { fontSize: 14, lineHeight: 19, textAlign: 'center', marginTop: 6 },
  body: { fontSize: 15, lineHeight: 21, marginTop: 10, marginBottom: 6 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  scrollIn: { paddingBottom: 6 },
  release: { marginTop: 6, marginBottom: 6 },
  relTitle: { fontSize: 16, marginBottom: 8 },
  item: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8, paddingRight: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 8, marginRight: 10 },
  itemText: { flex: 1, fontSize: 14.5, lineHeight: 21 },
  sep: { height: StyleSheet.hairlineWidth, marginVertical: 12 },
  termsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  termsHint: { fontSize: 13, lineHeight: 18, marginTop: 4 },
  terms: { borderRadius: 12, padding: 12, marginTop: 8 },
  termsH: { fontSize: 14, marginTop: 10, marginBottom: 4 },
  termsP: { fontSize: 13, lineHeight: 19 },
  agree: { fontSize: 12.5, textAlign: 'center', marginTop: 12 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 12, alignSelf: 'stretch' },
  btn: { flex: 1, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnGhost: { borderWidth: 1.2 },
  btnText: { fontSize: 16 },
});
