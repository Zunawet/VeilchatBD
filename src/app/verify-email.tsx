import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, StyleSheet, View } from 'react-native';

import { accountErrorMessage, getAccount, type AuthUser } from '@/auth/account';
import { addingAccount } from '@/accounts/switch';
import { AddAccountBar } from '@/components/accounts/AddAccountBar';
import { completeSignIn } from '@/auth/session';
import { FormNotice, type Notice } from '@/components/auth/FormNotice';
import { AuthHeader } from '@/components/decor/AuthHeader';
import { Icon } from '@/components/icons/Icon';
import { RoundArrowButton } from '@/components/ui/Buttons';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useFrameInsets } from '@/hooks/useInsets';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { states } from '@/theme/tokens';
import { Rise, Swap } from '@/motion/kit';

const A = metrics.auth;
const RESEND_SECONDS = 45;
/** how often we ask Firebase whether the link was opened */
const POLL_MS = 4000;

/**
 * Verify email — layout of Login / Sign Up _ OTP (header caption "Sent to : …", clock + Resend row,
 * round arrow). No Figma frame exists for email links; nothing here is a code entry.
 */
export default function VerifyEmailScreen() {
  const { colors } = useTheme();
  const { topShift } = useFrameInsets();
  const account = getAccount();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const done = useRef(false);

  const finish = useCallback(async (u: AuthUser) => {
    if (done.current) return;
    done.current = true;
    AccessibilityInfo.announceForAccessibility('Email verified');
    await completeSignIn(u, u.displayName);
  }, []);

  /** true when verified (and continues) */
  const check = useCallback(async (): Promise<boolean> => {
    if (!account || done.current) return false;
    const u = await account.reload().catch(() => null);
    if (!u) return false;
    setUser(u);
    if (u.emailVerified) {
      await finish(u);
      return true;
    }
    return false;
  }, [account, finish]);

  useEffect(() => {
    if (!account) return;
    void account.current().then((u) => (u ? setUser(u) : router.replace(addingAccount() ? { pathname: '/login', params: { add: '1' } } : '/login')));
    const poll = setInterval(() => void check(), POLL_MS);
    // the link is usually opened in the mail app — check as soon as we come back
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void check());
    return () => {
      clearInterval(poll);
      sub.remove();
    };
  }, [account, check]);

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    const ok = await check();
    setBusy(false);
    if (!ok) {
      const text = 'Not verified yet. Open the link in the email we sent you';
      setNotice({ text, tone: 'error' });
      AccessibilityInfo.announceForAccessibility(text);
    }
  };

  const resend = async () => {
    if (!account) return;
    setSeconds(RESEND_SECONDS);
    try {
      await account.sendVerification();
      const text = 'A new link has been sent';
      setNotice({ text, tone: 'info' });
      AccessibilityInfo.announceForAccessibility(text);
    } catch (e) {
      setNotice({ text: accountErrorMessage(e), tone: 'error' });
    }
  };

  const skip = async () => {
    if (!user || done.current) return;
    done.current = true;
    // usable right away; listed in the email directory once the link is opened (checked on every start)
    await completeSignIn(user, user.displayName);
  };

  const switchAccount = async () => {
    await account?.signOut().catch(() => undefined);
    router.replace(addingAccount() ? { pathname: '/login', params: { add: '1' } } : '/login');
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <View style={[styles.form, { top: A.formTop + topShift }]}>
        <Rise i={0} dy={12}>
          <Text variant="20/regular" color="textHint" align="center">
            Open the link we emailed you.{'\n'}We’ll continue automatically.
          </Text>
        </Rise>
        <Rise i={1} dy={12} style={styles.timerRow}>
          <View style={layoutStyles.row} accessibilityLabel={seconds > 0 ? `Resend available in ${seconds} seconds` : 'You can resend the email now'}>
            <Icon name="Outline_ClockCircle" size={A.otp.timerIcon} color={colors.icon} />
            <Swap k={ss} dy={-4}>
              <Text variant="16/semiBold" style={styles.timerText}>{`${mm} : ${ss}`}</Text>
            </Swap>
          </View>
          <Pressable accessibilityLabel="Resend email" onPress={() => void resend()} disabled={seconds > 0} style={[styles.resend, seconds > 0 ? styles.dim : null]}>
            <Text variant="16/regular" color="textHint" style={styles.underline}>
              Resend Email
            </Text>
          </Pressable>
        </Rise>
        <FormNotice notice={notice} />
        <Rise i={2} dy={14} style={styles.row}>
          <Pressable accessibilityLabel="Skip for now" feedback="chip" onPress={() => void skip()} disabled={!user}>
            <Text variant="16/semiBold" color="textLabel">
              Skip for now
            </Text>
          </Pressable>
          <RoundArrowButton label="I opened the link" onPress={() => void confirm()} loading={busy} disabled={!user} />
        </Rise>
      </View>
      <AuthHeader
        title="Verify"
        subtitle={'Check your\ninbox'}
        caption={user ? `Sent to :\n${user.email}` : undefined}
        align="end"
        pill={{ title: 'Login', leading: 'Outline_ArrowLeft', wide: true, onPress: () => void switchAccount() }}
        discX="otp"
        discY="default"
      />
      <AddAccountBar title="Adding an account" />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { position: 'absolute', left: metrics.frame.margin, right: metrics.frame.margin },
  timerRow: { marginTop: A.hintToInput, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  timerText: { marginLeft: A.otp.timerGap },
  resend: { marginLeft: A.otp.resendGap },
  dim: { opacity: states.disabledOpacity },
  underline: { textDecorationLine: 'underline' },
  row: { marginTop: A.rowGap, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
