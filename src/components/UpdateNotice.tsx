/**
 * "Update available" notice (both looks). Slides up from the bottom over a soft scrim; Update
 * downloads the APK with a progress bar and opens Android's installer. Later snoozes the version
 * for a day (Settings keeps an "Update" row). Calm: fade + small slide, an easing progress bar.
 */
import { useEffect } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAccounts } from '@/accounts/store';
import { palette } from '@/components/UpdateGate';
import { EASE, useProgress } from '@/motion/kit';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { cancelDownload, CURRENT_VERSION, fmtMB, snoozeUpdate, startUpdate, useUpdater } from '@/update/updater';
import { WgIcon } from '@/wegram/Icon';
import { F } from '@/wegram/theme';

export function UpdateNotice() {
  const u = useUpdater();
  const mode = useSettings((s) => s.appMode);
  const accepted = useSettings((s) => s.acceptedVersion);
  const switching = useAccounts((s) => s.switching);
  const { scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const pal = palette(mode, scheme === 'dark');
  // never on top of the "What's new / Terms" gate or an account hand-over
  const show = u.open && !!u.latest && accepted === CURRENT_VERSION && !switching;

  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withTiming(show ? 1 : 0, { duration: show ? 280 : 200, easing: EASE }));
  }, [show, p]);
  const scrim = useAnimatedStyle(() => ({ opacity: p.value }));
  const card = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: (1 - p.value) * 28 }] }));
  const bar = useProgress(u.progress < 0 ? 0.5 : u.progress, 220);

  useEffect(() => {
    if (!show) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      snoozeUpdate();
      return true;
    });
    return () => sub.remove();
  }, [show]);

  const l = u.latest;
  if (!l) return null;
  const downloading = u.phase === 'downloading';
  const installing = u.phase === 'installing';
  const ready = u.phase === 'ready';
  const android = Platform.OS === 'android';
  const size = l.size ? fmtMB(l.size) : '';
  const primary = !android ? 'Download' : ready ? 'Install' : installing ? 'Opening installer…' : 'Update';
  const status = downloading
    ? u.progress >= 0
      ? `Downloading… ${Math.round(u.progress * 100)}%${l.size ? ` · ${fmtMB(u.received)} of ${size}` : ''}`
      : `Downloading… ${fmtMB(u.received)}`
    : ready
      ? 'Downloaded. Tap Install, then confirm on the next screen.'
      : installing
        ? 'Confirm “Update” on Android’s screen. Your chats stay on this phone.'
        : '';

  return (
    <View pointerEvents={show ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, styles.root]} accessibilityViewIsModal={show}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: pal.scrim }, scrim]}>
        <Pressable accessibilityLabel="Later" style={StyleSheet.absoluteFill} onPress={downloading ? undefined : snoozeUpdate} />
      </Animated.View>
      <Animated.View style={[styles.card, { backgroundColor: pal.card, marginBottom: insets.bottom + 12 }, card]} testID="update-notice">
        <View style={styles.head}>
          <View style={[styles.badge, { backgroundColor: pal.soft }]}>
            <WgIcon name="download" size={26} color={pal.accent} width={1.9} />
          </View>
          <View style={styles.headText}>
            <Text style={[styles.title, { color: pal.text, fontFamily: F.semi }]}>Update available</Text>
            <Text style={[styles.sub, { color: pal.sub, fontFamily: F.regular }]}>
              Veilchat {l.version}
              {size ? ` · ${size}` : ''} · you have {CURRENT_VERSION}
            </Text>
          </View>
        </View>

        {l.notes ? (
          <ScrollView style={[styles.notes, { backgroundColor: pal.termsBg }]} contentContainerStyle={styles.notesIn}>
            <Text style={[styles.notesText, { color: pal.text, fontFamily: F.regular }]}>{l.notes}</Text>
          </ScrollView>
        ) : null}

        {downloading || ready || installing ? (
          <View style={styles.progressWrap} accessibilityLiveRegion="polite">
            <View style={[styles.track, { backgroundColor: pal.soft }]}>
              <Animated.View style={[styles.fill, { backgroundColor: pal.accent }, bar]} />
            </View>
            <Text style={[styles.status, { color: pal.sub, fontFamily: F.regular }]}>{status}</Text>
          </View>
        ) : u.phase === 'error' ? (
          <Text style={[styles.status, styles.error, { fontFamily: F.regular }]} accessibilityLiveRegion="assertive">
            {u.error}
          </Text>
        ) : (
          <Text style={[styles.status, { color: pal.sub, fontFamily: F.regular }]}>
            {android ? 'Android will ask you to confirm the update. Your chats and accounts stay as they are.' : 'Opens the download page on GitHub.'}
          </Text>
        )}

        <View style={styles.btnRow}>
          {downloading ? (
            <Btn label="Cancel" ghost pal={pal} onPress={cancelDownload} />
          ) : (
            <Btn label="Later" ghost pal={pal} onPress={snoozeUpdate} testID="update-later" />
          )}
          {downloading ? (
            <Btn label="Hide" pal={pal} onPress={() => useUpdater.getState().set({ open: false })} />
          ) : (
            <Btn label={u.phase === 'error' ? 'Try again' : primary} pal={pal} disabled={installing} onPress={() => void startUpdate()} testID="update-now" />
          )}
        </View>
      </Animated.View>
    </View>
  );
}

function Btn({ label, ghost, pal, onPress, disabled, testID }: { label: string; ghost?: boolean; pal: ReturnType<typeof palette>; onPress: () => void; disabled?: boolean; testID?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.btn, ghost ? [styles.ghost, { borderColor: pal.line }] : { backgroundColor: pal.accent }, { opacity: disabled ? 0.55 : pressed ? 0.8 : 1 }]}>
      <Text style={[styles.btnText, { color: ghost ? pal.text : pal.onAccent, fontFamily: F.medium }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 800, elevation: 800, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 12 },
  card: { width: '100%', maxWidth: 460, maxHeight: '80%', borderRadius: 22, padding: 18, boxShadow: '0px 10px 30px rgba(0, 0, 0, 0.18)' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headText: { flex: 1, minWidth: 0 },
  badge: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 19, lineHeight: 24 },
  sub: { fontSize: 13.5, lineHeight: 18, marginTop: 2 },
  notes: { marginTop: 14, borderRadius: 14, maxHeight: 190, flexGrow: 0 },
  notesIn: { padding: 12 },
  notesText: { fontSize: 14, lineHeight: 20 },
  progressWrap: { marginTop: 14 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  status: { marginTop: 12, fontSize: 13, lineHeight: 18 },
  error: { color: '#E5484D' },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  btn: { flex: 1, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  ghost: { borderWidth: StyleSheet.hairlineWidth * 2 },
  btnText: { fontSize: 16 },
});
