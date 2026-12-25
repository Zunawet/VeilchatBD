import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Keyboard, ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { accountErrorMessage, getAccount, isCancel, isEmail, PASSWORD_MIN, type AuthUser } from '@/auth/account';
import { addingAccount } from '@/accounts/switch';
import { AddAccountBar } from '@/components/accounts/AddAccountBar';
import { completeSignIn, nameFromEmail, needsVerification } from '@/auth/session';
import { rememberLoginPassword } from '@/backup/manager';
import { AuthField } from '@/components/auth/AuthField';
import { AvatarPlaceholder } from '@/components/auth/AvatarPlaceholder';
import { FormNotice, type Notice } from '@/components/auth/FormNotice';
import { RememberMe } from '@/components/auth/RememberMe';
import { GoogleButton, OrDivider } from '@/components/auth/Social';
import { AuthHeader } from '@/components/decor/AuthHeader';
import { RoundArrowButton } from '@/components/ui/Buttons';
import { Text } from '@/components/ui/Text';
import { useAuthKeyboard } from '@/hooks/useAuthKeyboard';
import { useFrameInsets } from '@/hooks/useInsets';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { Rise, Swap, useProgress } from '@/motion/kit';

const A = metrics.auth;
const NAME_MAX = 64;

/**
 * Register — Figma "Sign Up" frames.
 *  1. account: Sign Up _ Empty/Filled layout (← Login pill, right-aligned title) with Email + Password + Google
 *  2. info:    Sign Up _ User Information Empty / Typing / Filled (avatar + "Your Name")
 * Password accounts then confirm their email (verify-email); Google accounts are already verified.
 */
export default function RegisterScreen() {
  const { colors } = useTheme();
  const { topShift, bottom } = useFrameInsets();
  const kb = useAuthKeyboard();
  const account = getAccount();
  const params = useLocalSearchParams<{ step?: string }>();
  const [step, setStep] = useState<'account' | 'info'>(params.step === 'info' ? 'info' : 'account');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<'password' | 'google' | 'name' | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  // arriving from Login after a first-time Google sign-in
  useEffect(() => {
    if (params.step !== 'info' || !account) return;
    void account.current().then((u) => {
      if (!u) return setStep('account');
      setUser(u);
      setName(u.displayName || nameFromEmail(u.email));
    });
  }, [params.step, account]);

  const fail = (e: unknown) => {
    setBusy(null);
    if (isCancel(e)) return;
    const text = accountErrorMessage(e);
    setNotice({ text, tone: 'error' });
    AccessibilityInfo.announceForAccessibility(text);
  };

  const toInfo = (u: AuthUser) => {
    setUser(u);
    setName(u.displayName || nameFromEmail(u.email));
    setNotice(null);
    setBusy(null);
    setStep('info');
    AccessibilityInfo.announceForAccessibility('Account created. Enter your name');
  };

  const passwordShort = password.length > 0 && password.length < PASSWORD_MIN;
  const canCreate = isEmail(email) && password.length >= PASSWORD_MIN && account !== null;

  const create = async () => {
    if (!canCreate || busy || !account) return;
    Keyboard.dismiss();
    setNotice(null);
    setBusy('password');
    try {
      const created = await account.register(email.trim(), password);
      rememberLoginPassword(password);
      toInfo(created);
    } catch (e) {
      fail(e);
    }
  };

  const google = async () => {
    if (busy || !account) return;
    setNotice(null);
    setBusy('google');
    try {
      const res = await account.google();
      if (!res) return setBusy(null);
      toInfo(res.user);
    } catch (e) {
      fail(e);
    }
  };

  const saveName = async () => {
    const clean = name.trim().slice(0, NAME_MAX);
    if (!clean || busy || !account || !user) return;
    Keyboard.dismiss();
    setBusy('name');
    try {
      await account.setDisplayName(clean);
      if (needsVerification(user)) {
        setBusy(null);
        router.replace('/verify-email');
        return;
      }
      await completeSignIn(user, clean);
    } catch (e) {
      fail(e);
    }
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace(addingAccount() ? { pathname: '/login', params: { add: '1' } } : '/login'));

  if (step === 'info') {
    const fieldTop = (kb.raised ? A.infoFieldTopKeyboard : A.infoFieldTop) + topShift;
    return (
      <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
        <ScrollView
          style={layoutStyles.fill}
          contentContainerStyle={[styles.form, { paddingTop: fieldTop, paddingBottom: bottom + A.rowGap }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeIn.duration(motion.popup)}>
            <AuthField
              icon="Bold_User"
              value={name}
              onChangeText={(v) => {
                setName(v.slice(0, NAME_MAX));
                setNotice(null);
              }}
              placeholder="Your Name"
              accessibilityLabel="Your name"
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="done"
              onSubmitEditing={() => void saveName()}
              onFocus={kb.onFocus}
              onBlur={kb.onBlur}
            />
            <FormNotice notice={notice} />
            <View style={[styles.row, styles.rowEnd]}>
              <RoundArrowButton label="Continue" onPress={() => void saveName()} disabled={!name.trim() || !user} loading={busy === 'name'} />
            </View>
          </Animated.View>
        </ScrollView>
        <AuthHeader
          title="Register"
          align="end"
          pill={{ title: 'Login', leading: 'Outline_ArrowLeft', wide: true, onPress: back }}
          discX="center"
          discY={kb.raised ? 'keyboard' : 'center'}>
          <AvatarPlaceholder />
        </AuthHeader>
        {!kb.raised ? <AddAccountBar title="Adding an account" /> : null}
      </View>
    );
  }

  const formTop = (kb.raised ? A.emailTopKeyboard : A.emailTop) + topShift;
  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <ScrollView
        style={layoutStyles.fill}
        contentContainerStyle={[styles.form, { paddingTop: formTop, paddingBottom: bottom + A.rowGap }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <Rise i={0} dy={14}>
        <AuthField
          icon="Bold_Letter"
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            setNotice(null);
          }}
          placeholder="Email"
          accessibilityLabel="Email"
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          onFocus={kb.onFocus}
          onBlur={kb.onBlur}
        />
        </Rise>
        <View style={styles.gap} />
        <Rise i={1} dy={14}>
        <AuthField
          ref={passwordRef}
          icon="Outline_Password"
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            setNotice(null);
          }}
          placeholder="Password"
          accessibilityLabel={`Password, at least ${PASSWORD_MIN} characters`}
          secure
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={() => void create()}
          onFocus={kb.onFocus}
          onBlur={kb.onBlur}
        />
        <StrengthMeter password={password} />
        </Rise>
        {notice ? (
          <FormNotice notice={notice} />
        ) : (
          <Text variant="16/regular" color={passwordShort ? 'errorText' : 'textHint'} style={styles.hint}>
            {`At least ${PASSWORD_MIN} characters`}
          </Text>
        )}
        <Rise i={2} dy={14} style={styles.row}>
          <RememberMe />
          <RoundArrowButton label="Create account" onPress={() => void create()} disabled={!canCreate} loading={busy === 'password'} />
        </Rise>
        <Rise i={3} dy={0}>
          <OrDivider />
        </Rise>
        <Rise i={4} dy={14}>
          <GoogleButton title="Sign up with Google" onPress={() => void google()} loading={busy === 'google'} disabled={account === null} />
        </Rise>
      </ScrollView>
      <AuthHeader
        title="Register"
        subtitle={addingAccount() ? 'Create another\naccount' : 'Create your\naccount'}
        align="end"
        pill={{ title: 'Login', leading: 'Outline_ArrowLeft', wide: true, onPress: back }}
        discX="otp"
        discY={kb.raised ? 'keyboard' : 'default'}
      />
      {!kb.raised ? <AddAccountBar title="Adding an account" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { paddingHorizontal: metrics.frame.margin, flexGrow: 1 },
  gap: { height: A.field.gap },
  hint: { marginTop: A.field.hintTop },
  row: { marginTop: A.rowGap, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowEnd: { justifyContent: 'flex-end' },
});

/** Password strength: a thin bar that eases to the score and shifts red → amber → green. */
function StrengthMeter({ password }: { password: string }) {
  const { colors } = useTheme();
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(password)).length;
  const score = !password ? 0 : Math.min(1, (Math.min(password.length, 16) / 16) * 0.6 + (kinds / 4) * 0.4);
  const fill = useProgress(score, 360);
  const label = !password ? '' : score < 0.45 ? 'Weak' : score < 0.75 ? 'Good' : 'Strong';
  const tint = score < 0.45 ? '#EF5350' : score < 0.75 ? '#FFA726' : '#43A047';
  return (
    <View style={meter.row} accessibilityLabel={label ? `Password strength: ${label}` : undefined} accessibilityLiveRegion="polite">
      <View style={[meter.track, { backgroundColor: colors.inputLine }]}>
        <Animated.View style={[meter.fill, { backgroundColor: tint }, fill]} />
      </View>
      <Swap k={label} style={meter.label}>
        <Text variant="12/medium" style={{ color: tint }}>
          {label}
        </Text>
      </Swap>
    </View>
  );
}

const meter = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, height: 16 },
  track: { flex: 1, height: 3, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 3, borderRadius: 2 },
  label: { width: 48 },
});
