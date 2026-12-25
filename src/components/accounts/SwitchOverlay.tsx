/**
 * Full-screen hand-over while the app swaps accounts (accounts/switch.ts drives the phases):
 * cover (fade in) → loading (stores swap behind it) → reveal (fade out over the other account's
 * chats). Calm: fades, a small rise of the card and an easing progress line — no bounce, no loops.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, Text as RNText, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useAccounts, type Switching } from '@/accounts/store';
import { SWITCH_COVER_MS, SWITCH_REVEAL_MS } from '@/accounts/switch';
import { Avatar } from '@/components/ui/Avatar';
import { Gradient } from '@/components/ui/Gradient';
import { Text } from '@/components/ui/Text';
import { EASE, useProgress } from '@/motion/kit';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { F, useWg } from '@/wegram/theme';
import { WgAvatar } from '@/wegram/ui';

const AV = 84;

const CAPTION: Record<NonNullable<Switching>['reason'], string> = { switch: 'SWITCHING TO', add: 'SIGNING IN TO', logout: 'LOGGED OUT · OPENING' };

export function SwitchOverlay() {
  const s = useAccounts((x) => x.switching);
  const wegram = useSettings((x) => x.appMode) === 'wegram';
  const { colors } = useTheme();
  const wg = useWg();
  // keep the last target on screen while the overlay fades out
  const [shown, setShown] = useState<NonNullable<Switching> | null>(s);
  if (s && s !== shown) setShown(s);

  const visible = !!s && s.phase !== 'reveal';
  const o = useSharedValue(0);
  useEffect(() => {
    o.set(withTiming(visible ? 1 : 0, { duration: visible ? SWITCH_COVER_MS : SWITCH_REVEAL_MS, easing: EASE }));
  }, [visible, o]);
  const fade = useAnimatedStyle(() => ({ opacity: o.value }));
  const lift = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: (1 - o.value) * 14 }, { scale: 0.96 + 0.04 * o.value }] }));
  const bar = useProgress(!s ? 0 : s.phase === 'cover' ? 0.35 : s.phase === 'loading' ? 0.85 : 1, s?.phase === 'loading' ? 900 : 300);

  const bg = wegram ? wg.bg : colors.bg;
  const text = wegram ? wg.text : colors.textTitle;
  const sub = wegram ? wg.textSecondary : colors.textMeta;
  const track = wegram ? wg.sep : colors.hairline;
  const fill = wegram ? wg.accent : colors.solidButtonBg;

  if (!shown) return null;
  const name = shown.to.name || shown.to.email;
  return (
    <Animated.View pointerEvents={s ? 'auto' : 'none'} style={[styles.fill, { backgroundColor: bg }, fade]} accessibilityViewIsModal accessibilityLiveRegion="polite" accessibilityLabel={`${CAPTION[shown.reason].toLowerCase()} ${name}`}>
      <Animated.View style={[styles.card, lift]}>
        {wegram ? (
          <WgAvatar id={shown.to.publicKey || shown.to.email} name={name} size={AV} uri={shown.to.avatar} />
        ) : (
          <Gradient kind="lightBlue" style={styles.ring}>
            <View style={[styles.ringGap, { backgroundColor: bg }]}>
              <Avatar uri={shown.to.avatar} name={name} size={AV - 8} />
            </View>
          </Gradient>
        )}
        {wegram ? (
          <>
            <RNText style={[styles.wgCaption, { color: sub }]}>{CAPTION[shown.reason]}</RNText>
            <RNText numberOfLines={1} style={[styles.wgName, { color: text }]}>
              {name}
            </RNText>
            <RNText numberOfLines={1} style={[styles.wgEmail, { color: sub }]}>
              {shown.to.email}
            </RNText>
          </>
        ) : (
          <>
            <Text variant="12/semiBold" color="textMeta" style={styles.caption}>
              {CAPTION[shown.reason]}
            </Text>
            <Text variant="22/semiBold" color="textTitle" numberOfLines={1}>
              {name}
            </Text>
            <Text variant="14/regular" color="textMeta" numberOfLines={1}>
              {shown.to.email}
            </Text>
          </>
        )}
        <View style={[styles.track, { backgroundColor: track }]}>
          <Animated.View style={[styles.bar, { backgroundColor: fill }, bar]} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 50, alignItems: 'center', justifyContent: 'center' },
  card: { alignItems: 'center', paddingHorizontal: 32, maxWidth: 360 },
  ring: { width: AV, height: AV, borderRadius: AV / 2, alignItems: 'center', justifyContent: 'center' },
  ringGap: { width: AV - 4, height: AV - 4, borderRadius: (AV - 4) / 2, alignItems: 'center', justifyContent: 'center' },
  caption: { marginTop: 18, marginBottom: 4, letterSpacing: 1.2 },
  wgCaption: { marginTop: 18, marginBottom: 4, fontFamily: F.medium, fontSize: 12, letterSpacing: 1.2 },
  wgName: { fontFamily: F.semi, fontSize: 22 },
  wgEmail: { fontFamily: F.regular, fontSize: 15, marginTop: 2 },
  track: { width: 96, height: 3, borderRadius: 2, marginTop: 22, overflow: 'hidden' },
  bar: { height: 3, borderRadius: 2 },
});
