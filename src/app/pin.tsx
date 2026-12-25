import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { OtpInput } from '@/components/auth/OtpInput';
import { PageHeader } from '@/components/PageHeader';
import { SuccessModal } from '@/components/settings/SuccessModal';
import { PillButtons } from '@/components/ui/PillButtons';
import { Text } from '@/components/ui/Text';
import { goBack } from '@/utils/nav';
import { useShake } from '@/motion/kit';
import { chatHref, chatsHome } from '@/wegram/mode';
import { authenticateBiometric, checkPin, savePin, unlockChat } from '@/auth/lock';
import { logout } from '@/auth/session';
import { useFrameInsets } from '@/hooks/useInsets';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';

const P = metrics.pin;
type Mode = 'setup' | 'change' | 'unlock' | 'chat';
type Step = 'current' | 'new' | 'confirm';

const SUBTITLE: Record<Step, string> = {
  current: 'Enter your current PIN',
  new: 'Protect your account with a secure PIN',
  confirm: 'Enter the same PIN again to confirm',
};

/** Frames: Setting PIN Security (empty / typing / filled). Also the unlock screen on cold start. */
export default function PinScreen() {
  const { colors } = useTheme();
  const { bottom } = useFrameInsets();
  const params = useLocalSearchParams<{ mode?: string; id?: string }>();
  const mode: Mode = params.mode === 'change' || params.mode === 'unlock' || params.mode === 'chat' ? params.mode : 'setup';
  // unlock = whole app on cold start; chat = one Protected Chat
  const unlocking = mode === 'unlock' || mode === 'chat';
  const security = useSettings((s) => s.security);
  const pinHash = useSettings((s) => s.pinHash);
  const [step, setStep] = useState<Step>(mode === 'setup' ? 'new' : 'current');
  const SUB_UNLOCK = mode === 'chat' ? 'Enter your PIN to open this chat' : 'Enter your PIN';
  const [value, setValue] = useState('');
  const [first, setFirst] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fails, setFails] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [success, setSuccess] = useState(false);
  const biometric = unlocking && (security.face || security.fingerprint);
  const hasPin = !!pinHash && security.pin;

  const chatId = params.id;
  const unlock = useCallback(() => {
    if (mode === 'chat' && chatId) {
      unlockChat(chatId);
      router.replace(chatHref(chatId));
    } else router.replace(chatsHome());
  }, [mode, chatId]);
  const tryBiometric = useCallback(async () => {
    if (await authenticateBiometric(mode === 'chat' ? 'Unlock this chat' : 'Unlock Veilchat')) unlock();
  }, [unlock, mode]);
  useEffect(() => {
    if (biometric) void tryBiometric();
  }, [biometric, tryBiometric]);

  const wrong = useShake(8);
  const fail = (msg: string) => {
    wrong.shake();
    setError(msg);
    setValue('');
    AccessibilityInfo.announceForAccessibility(msg);
  };

  const submit = () => {
    if (value.length < P.length) return;
    if (Date.now() < lockedUntil) return fail('Too many attempts. Try again in a moment.');
    setError(null);
    if (step === 'current') {
      if (!checkPin(value)) {
        const n = fails + 1;
        setFails(n);
        if (n >= P.maxAttempts) {
          setLockedUntil(Date.now() + P.lockoutMs);
          setFails(0);
          return fail('Too many attempts. Wait 30 seconds.');
        }
        return fail('Wrong PIN');
      }
      if (unlocking) return unlock();
      setStep('new');
      setValue('');
      return;
    }
    if (step === 'new') {
      setFirst(value);
      setStep('confirm');
      setValue('');
      return;
    }
    if (value !== first) {
      setStep('new');
      setFirst('');
      return fail('PINs didn’t match. Try again.');
    }
    savePin(value);
    setSuccess(true);
  };

  const skip = () => {
    if (mode === 'unlock') void logout();
    else goBack();
  };

  const title = mode === 'unlock' ? 'Unlock' : mode === 'chat' ? 'Protected Chat' : 'PIN Security';
  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <PageHeader title={title} onBack={mode === 'unlock' ? skip : undefined} />
      <Animated.View key={step} entering={FadeIn.duration(motion.popup)} style={styles.subtitle}>
        <Text variant="16/regular" color="textTitle" align="center">
          {unlocking && !hasPin ? 'Use your face or fingerprint to unlock' : unlocking ? SUB_UNLOCK : SUBTITLE[step]}
        </Text>
      </Animated.View>
      {!unlocking || hasPin ? (
        <Animated.View style={[styles.cells, wrong.style]}>
          <OtpInput
            key={step}
            value={value}
            onChange={(v) => {
              setValue(v);
              if (error) setError(null);
            }}
            error={!!error}
            onSubmit={submit}
            length={P.length}
            gap={P.cellGap}
            label={SUBTITLE[step]}
            oneTimeCode={false}
          />
        </Animated.View>
      ) : null}
      {error ? (
        <Animated.View entering={FadeIn.duration(motion.popup)} style={styles.error}>
          <Text variant="16/regular" color="errorText" align="center" accessibilityLiveRegion="assertive">
            {error}
          </Text>
        </Animated.View>
      ) : null}
      <View style={[styles.footer, { bottom: P.footerBottom + bottom }]}>
        <PillButtons
          cancel={mode === 'unlock' ? 'Logout' : mode === 'chat' ? 'Cancel' : 'Skip'}
          confirm={biometric && value.length < P.length ? 'Biometrics' : 'Continue'}
          onCancel={skip}
          onConfirm={biometric && value.length < P.length ? () => void tryBiometric() : submit}
          disabled={!(biometric && value.length < P.length) && value.length < P.length}
        />
      </View>
      <SuccessModal
        visible={success}
        detail="Your PIN is set. You’ll need it to open Veilchat."
        onDone={() => {
          setSuccess(false);
          goBack();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  subtitle: { marginTop: metrics.page.contentGap, marginHorizontal: metrics.frame.margin },
  cells: { marginTop: P.cellsTop, marginHorizontal: metrics.frame.margin },
  error: { marginTop: metrics.auth.otp.errorTop, marginHorizontal: metrics.frame.margin },
  footer: { position: 'absolute', left: 0, right: 0 },
});
