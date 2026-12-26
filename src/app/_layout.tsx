import '@/p2p/polyfill';
import { Poppins_300Light } from '@expo-google-fonts/poppins/300Light';
import { Poppins_500Medium } from '@expo-google-fonts/poppins/500Medium';
import { Roboto_300Light, Roboto_400Regular, Roboto_500Medium, Roboto_600SemiBold, Roboto_700Bold, useFonts } from '@expo-google-fonts/roboto';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { WebFrame } from '@/components/WebFrame';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { maybeLoadDemo } from '@/data/demo';
import { useP2PEngine } from '@/p2p/useEngine';
import { CallOverlay } from '@/calls/CallOverlay';
import { UpdateGate } from '@/components/UpdateGate';
import { useBackupScheduler } from '@/hooks/useBackupScheduler';
import { useAccountsKeeper } from '@/accounts/poller';
import { SwitchOverlay } from '@/components/accounts/SwitchOverlay';
import { UpdateNotice } from '@/components/UpdateNotice';
import { useUpdateChecker } from '@/update/useUpdateChecker';
import { installWebFocusReset } from '@/web/focusReset';
import { ScreenEnter, type EnterKind } from '@/components/motion/ScreenEnter';
import { MotionConfig, useReduceMotion, useSystemMotionOff } from '@/motion/config';

SplashScreen.preventAutoHideAsync();
installWebFocusReset();
maybeLoadDemo();

/** Route → transition. Native: react-native-screens animations; web: ScreenEnter. */
const TRANSITIONS: Record<
  string,
  {
    native: 'none' | 'fade' | 'ios_from_right' | 'slide_from_bottom' | 'fade_from_bottom';
    web: EnterKind;
  }
> = {
  index: { native: 'none', web: 'none' },
  loading: { native: 'none', web: 'none' },
  intro: { native: 'fade', web: 'fade' },
  login: { native: 'fade', web: 'fade' },
  register: { native: 'ios_from_right', web: 'push' },
  'verify-email': { native: 'ios_from_right', web: 'push' },
  '(tabs)': { native: 'fade', web: 'fade' },
  'chat/[id]': { native: 'ios_from_right', web: 'push' },
  'add-friend': { native: 'slide_from_bottom', web: 'modal' },
  'add/[peer]': { native: 'fade_from_bottom', web: 'modal' },
  'create-group': { native: 'slide_from_bottom', web: 'modal' },
  'info/[id]': { native: 'ios_from_right', web: 'push' },
  invite: { native: 'ios_from_right', web: 'push' },
  security: { native: 'ios_from_right', web: 'push' },
  pin: { native: 'fade_from_bottom', web: 'modal' },
  notifications: { native: 'ios_from_right', web: 'push' },
  terms: { native: 'ios_from_right', web: 'push' },
  privacy: { native: 'ios_from_right', web: 'push' },
  about: { native: 'fade', web: 'fade' },
  help: { native: 'ios_from_right', web: 'push' },
  backup: { native: 'ios_from_right', web: 'push' },
  restore: { native: 'fade', web: 'fade' },
  switch: { native: 'fade', web: 'none' },
  wegram: { native: 'fade', web: 'fade' },
  'wg/new': { native: 'slide_from_bottom', web: 'modal' },
  'call-pick': { native: 'slide_from_bottom', web: 'modal' },
};
const DEFAULT_TRANSITION = { native: 'ios_from_right', web: 'push' } as const;

function ThemedStack() {
  const { colors, scheme } = useTheme();
  useP2PEngine();
  useBackupScheduler();
  useAccountsKeeper();
  useUpdateChecker();
  // phone animations off but Veilchat's on → Android would cut between screens, so our own enter stands in
  const reduce = useReduceMotion();
  const jsEnter = useSystemMotionOff() && !reduce;
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <WebFrame>
        <Stack
          screenOptions={({ route }) => ({
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: jsEnter || reduce ? 'none' : (TRANSITIONS[route.name] ?? DEFAULT_TRANSITION).native,
            gestureEnabled: true,
            animationMatchesGesture: true,
          })}
          screenLayout={({ route, children }) => <ScreenEnter kind={reduce ? 'none' : (TRANSITIONS[route.name] ?? DEFAULT_TRANSITION).web} force={jsEnter}>{children}</ScreenEnter>}
        />
        <UpdateNotice />
        <UpdateGate />
        <CallOverlay />
        <SwitchOverlay />
      </WebFrame>
    </>
  );
}

/**
 * Last-resort screen: a render error shows this (with the message, so it can be
 * reported) instead of closing the app. Deliberately uses only core RN — no
 * theme, fonts or native modules that might be what failed.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <View style={ebStyles.root}>
      <Text style={ebStyles.title}>Something went wrong</Text>
      <ScrollView style={ebStyles.box}>
        <Text selectable style={ebStyles.msg}>
          {error?.message || String(error)}
        </Text>
      </ScrollView>
      <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={retry} style={ebStyles.btn}>
        <Text style={ebStyles.btnText}>Try again</Text>
      </Pressable>
    </View>
  );
}

const ebStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF', padding: 24, paddingTop: 72, gap: 16 },
  title: { fontSize: 20, fontWeight: '600', color: '#1B1B1B' },
  box: { flexGrow: 0, maxHeight: 320, borderRadius: 12, backgroundColor: '#F2F2F7', padding: 12 },
  msg: { fontSize: 13, color: '#3C3C43' },
  btn: { height: 48, borderRadius: 24, backgroundColor: '#20A0D8', alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
});

export default function RootLayout() {
  const [loaded] = useFonts({
    Roboto_300Light,
    Roboto_400Regular,
    Roboto_500Medium,
    Roboto_600SemiBold,
    Roboto_700Bold,
    Poppins_300Light,
    Poppins_500Medium,
  });
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);
  if (!loaded) return null;
  return (
    <GestureHandlerRootView style={layoutStyles.fill}>
      <MotionConfig />
      <SafeAreaProvider>
        <ThemeProvider>
          <ThemedStack />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
