import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { AccessibilityInfo, Keyboard, ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';

import { accountErrorMessage, getAccount, isCancel, isEmail } from '@/auth/account';
import { completeSignIn, needsVerification } from '@/auth/session';
import { rememberLoginPassword } from '@/backup/manager';
import { AddAccountBar, useAddMode } from '@/components/accounts/AddAccountBar';
import { AuthField } from '@/components/auth/AuthField';
import { FormNotice, type Notice } from '@/components/auth/FormNotice';
import { RememberMe } from '@/components/auth/RememberMe';
import { GoogleButton, OrDivider } from '@/components/auth/Social';
import { AuthHeader } from '@/components/decor/AuthHeader';
import { RoundArrowButton } from '@/components/ui/Buttons';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useAuthKeyboard } from '@/hooks/useAuthKeyboard';
import { useFrameInsets } from '@/hooks/useInsets';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { Rise } from '@/motion/kit';

const A = metrics.auth;

/**
 * Login — Figma "Login" frames (header, disc, Remember me, round arrow) with the phone input replaced
 * by Email + Password fields styled like "Your Name" (Sign Up _ User Information), plus Google.
 */
export default function LoginScreen() {
  const { colors } = useTheme();
  const { topShift, bottom } = useFrameInsets();
  const kb = useAuthKeyboard();
  const account = getAccount();
  const adding = useAddMode();
  const params = useLocalSearchParams<{ email?: string }>();
  // adding: pre-fill only a re-login of a signed-out account (never the account you're already in)
  const [email, setEmail] = useState(() => (adding ? (params.email ?? '') : useSettings.getState().lastEmail));
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'password' | 'google' | 'reset' | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const canSubmit = isEmail(email) && password.length > 0 && account !== null;

  const fail = (e: unknown) => {
    setBusy(null);
    if (isCancel(e)) return;
    const text = accountErrorMessage(e);
    setNotice({ text, tone: 'error' });
    AccessibilityInfo.announceForAccessibility(text);
  };

  const submit = async () => {
    if (!canSubmit || busy || !account) return;
    Keyboard.dismiss();
    setNotice(null);
    setBusy('password');
    try {
      const user = await account.signIn(email.trim(), password);
      rememberLoginPassword(password);
      if (needsVerification(user)) {
        setBusy(null);
        router.push(adding ? { pathname: '/verify-email', params: { add: '1' } } : '/verify-email');
        return;
      }
      await completeSignIn(user, user.displayName);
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
      if (res.isNew) {
        // first Google sign-in: let them confirm the name (Sign Up _ User Information)
        setBusy(null);
        router.push({ pathname: '/register', params: adding ? { step: 'info', add: '1' } : { step: 'info' } });
        return;
      }
      await completeSignIn(res.user, res.user.displayName);
    } catch (e) {
      fail(e);
    }
  };

  const forgot = async () => {
    if (busy || !account) return;
    if (!isEmail(email)) {
      setNotice({ text: 'Enter your email above, then tap “Forgot password?”', tone: 'error' });
      return;
    }
    setBusy('reset');
    try {
      await account.sendPasswordReset(email.trim());
      setBusy(null);
      const text = `Password reset link sent to ${email.trim()}`;
      setNotice({ text, tone: 'info' });
      AccessibilityInfo.announceForAccessibility(text);
    } catch (e) {
      fail(e);
    }
  };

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
          accessibilityLabel="Password"
          secure
          error={notice?.tone === 'error' && notice.text.includes('password')}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
          onFocus={kb.onFocus}
          onBlur={kb.onBlur}
        />
        </Rise>
        <FormNotice notice={notice} />
        <Rise i={2} dy={14} style={styles.row}>
          <RememberMe />
          <RoundArrowButton label="Log in" onPress={() => void submit()} disabled={!canSubmit} loading={busy === 'password'} />
        </Rise>
        <Rise i={3} dy={0}>
          <OrDivider />
        </Rise>
        <Rise i={4} dy={14}>
        <GoogleButton title="Continue with Google" onPress={() => void google()} loading={busy === 'google'} disabled={account === null} />
        </Rise>
        <Pressable accessibilityLabel="Forgot password?" feedback="chip" onPress={() => void forgot()} disabled={busy === 'reset'} style={styles.link}>
          <Text variant="16/regular" color="textHint" align="center" style={styles.underline}>
            Forgot password?
          </Text>
        </Pressable>
      </ScrollView>
      {/* header after the form so the Register pill stays tappable above the scroll view */}
      <AuthHeader
        title={adding ? 'Add account' : 'Login'}
        subtitle={adding ? 'Log in to another\naccount' : 'Enter your\nemail address'}
        pill={{ title: 'Register', onPress: () => router.push(adding ? { pathname: '/register', params: { add: '1' } } : '/register') }}
        discX="default"
        discY={kb.raised ? 'keyboard' : 'default'}
      />
      {!kb.raised ? <AddAccountBar title="Adding an account" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { paddingHorizontal: metrics.frame.margin, flexGrow: 1 },
  gap: { height: A.field.gap },
  row: { marginTop: A.rowGap, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { marginTop: A.linkTop, alignSelf: 'center', padding: A.field.hintTop },
  underline: { textDecorationLine: 'underline' },
});
