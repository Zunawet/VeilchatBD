import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CreditStage, LogoStage, WelcomeStage } from '@/components/splash/Splash';
import { Text } from '@/components/ui/Text';
import { homeRoute } from '@/auth/session';
import { waitForHydration } from '@/hooks/useHydrated';
import { migrateAvatar } from '@/utils/avatar';
import { useIdentity } from '@/store/identity';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { splash as S } from '@/theme/splash';

const VERSION = Constants.expoConfig?.version ?? '';
const STAGE_MS = [S.stages.logo, S.stages.credit, S.stages.welcome];

/**
 * Launch sequence — plays on a full (cold) app start only; this route is never revisited while the
 * app stays in memory. Logo → "Made by Zunawet" → Welcome → app. Tap to move on. Storage loads meanwhile.
 */
export default function LoadingScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [stage, setStage] = useState(0);
  // the stage on screen lags `stage` so the old one has faded out before the next fades in
  const [shown, setShown] = useState(0);
  const leaving = useRef(false);
  const exit = useSharedValue(0);
  const signedIn = useSettings((s) => s.signedIn);
  const fullName = useIdentity((s) => s.identity?.displayName);
  const firstName = signedIn && fullName ? fullName.trim().split(/\s+/)[0] : undefined;

  useEffect(() => {
    if (shown === stage) return;
    const t = setTimeout(() => setShown(stage), S.out);
    return () => clearTimeout(t);
  }, [stage, shown]);

  const go = useCallback(async () => {
    // saved settings / identity must be loaded first, or a slow device looks "signed out"
    await waitForHydration();
    void migrateAvatar();
    const to = homeRoute();
    if (to === '/pin') router.replace({ pathname: '/pin', params: { mode: 'unlock' } });
    else router.replace(to);
  }, []);

  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    exit.set(
      withTiming(1, { duration: S.exit }, (f) => {
        if (f) runOnJS(go)();
      }),
    );
  }, [exit, go]);

  const next = useCallback(() => {
    if (stage < STAGE_MS.length - 1) setStage((s) => Math.min(s + 1, STAGE_MS.length - 1));
    else leave();
  }, [stage, leave]);

  useEffect(() => {
    const t = setTimeout(next, STAGE_MS[stage]);
    return () => clearTimeout(t);
  }, [stage, next]);

  const exitStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));
  const on = (i: number) => stage === i && shown === i;
  const fadeOut = FadeOut.duration(S.out);
  const fadeIn = FadeIn.duration(S.in);

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <Animated.View style={[styles.fill, exitStyle]}>
        <Pressable
          style={styles.fill}
          onPress={next}
          accessibilityRole="button"
          accessibilityLabel={stage < STAGE_MS.length - 1 ? 'Veilchat is starting. Double tap to skip' : 'Open Veilchat'}>
          {on(0) ? (
            <Animated.View key="logo" exiting={fadeOut} style={styles.fill} pointerEvents="none">
              <LogoStage />
            </Animated.View>
          ) : null}
          {on(1) ? (
            <Animated.View key="credit" entering={fadeIn} exiting={fadeOut} style={styles.fill} pointerEvents="none">
              <CreditStage />
            </Animated.View>
          ) : null}
          {on(2) ? (
            <Animated.View key="welcome" entering={fadeIn} style={styles.fill} pointerEvents="none">
              <WelcomeStage name={firstName} />
            </Animated.View>
          ) : null}
        </Pressable>
        {VERSION ? (
          <View style={[styles.footer, { paddingBottom: insets.bottom + 24 }]} pointerEvents="none">
            <Text variant="12/regular" color="textMeta" align="center">
              Version {VERSION}
            </Text>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
