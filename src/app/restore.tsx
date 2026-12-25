import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { getAccount } from '@/auth/account';
import { addingAccount } from '@/accounts/switch';
import { AddAccountBar } from '@/components/accounts/AddAccountBar';
import { abandonSignIn, afterRestore, finishSignIn, getPendingSignIn, startFresh } from '@/auth/session';
import { findAndRestore, restoreWithPassword } from '@/backup/manager';
import { PageHeader } from '@/components/PageHeader';
import { Icon } from '@/components/icons/Icon';
import { Bone, RowSkeletonList, SkeletonGroup } from '@/components/motion/Skeleton';
import { GradientButton } from '@/components/ui/Buttons';
import { FormField } from '@/components/ui/FormField';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useFrameInsets } from '@/hooks/useInsets';
import { useChats } from '@/store/chats';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { confirmAction } from '@/utils/notice';

const M = metrics.frame.margin;
const WELCOME_MS = 1100;

type Phase = { kind: 'checking' } | { kind: 'password'; reason: 'google' | 'changed' } | { kind: 'restoring' } | { kind: 'welcome'; chats: number };

/**
 * Shown right after signing in on a device that doesn't have this account yet (fresh install,
 * reinstall, or another account). Finds the account's backup — Firebase first, then the relays —
 * and restores friends, groups and messages; asks for the backup password only when needed.
 * NOT in Figma: built from the Profile/Settings components (PageHeader, FormField, Button).
 */
export default function RestoreScreen() {
  const { colors } = useTheme();
  const { bottom } = useFrameInsets();
  const pending = getPendingSignIn();
  const [phase, setPhase] = useState<Phase>({ kind: 'checking' });
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const started = useRef(false);

  const welcome = (chats: number) => {
    afterRestore();
    setPhase({ kind: 'welcome', chats });
    AccessibilityInfo.announceForAccessibility(`Welcome back. ${chats} chats restored`);
    setTimeout(() => void finishSignIn(), WELCOME_MS);
  };

  const fresh = async () => {
    await startFresh();
    await finishSignIn();
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!pending) {
      router.replace('/login');
      return;
    }
    void findAndRestore(pending.user).then(async (r) => {
      if (r.kind === 'restored') welcome(r.chats);
      else if (r.kind === 'needs-password') setPhase({ kind: 'password', reason: r.reason });
      else await fresh();
    });
    // runs once per sign-in
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async () => {
    if (!pending || password.length === 0 || phase.kind !== 'password') return;
    Keyboard.dismiss();
    setError('');
    const reason = phase.reason;
    setPhase({ kind: 'restoring' });
    const ok = await restoreWithPassword(pending.user, password).catch(() => false);
    if (ok) {
      welcome(useChats.getState().chats.length);
    } else {
      setPhase({ kind: 'password', reason });
      const text = 'That password didn’t open the backup. Try again';
      setError(text);
      AccessibilityInfo.announceForAccessibility(text);
    }
  };

  const skip = async () => {
    const yes = await confirmAction(
      'Start fresh?',
      'Your saved friends, groups and messages won’t be restored on this phone. Friends will need to add you again.',
      'Start fresh',
    );
    if (yes) await fresh();
  };

  const back = async () => {
    // adding another account: back = stay on the account you came from
    if (await abandonSignIn()) return;
    await getAccount()?.signOut().catch(() => undefined);
    router.replace('/login');
  };

  const busy = phase.kind === 'checking' || phase.kind === 'restoring';

  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <PageHeader title={addingAccount() ? 'Restore New Account' : 'Restore Chats'} onBack={() => (busy ? undefined : void back())} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottom + metrics.page.bottomPad }]} keyboardShouldPersistTaps="handled">
        {busy ? (
          <Animated.View key="busy" entering={FadeIn.duration(motion.fade)} style={styles.gap}>
            <Text variant="20/bold" color="textTitle" accessibilityLiveRegion="polite">
              {phase.kind === 'checking' ? 'Looking for your backup…' : 'Restoring your chats…'}
            </Text>
            <Text variant="16/regular" color="textMeta">
              {pending?.user.email ?? ''}
            </Text>
            <SkeletonGroup label={phase.kind === 'checking' ? 'Looking for your backup' : 'Restoring your chats'}>
              <View style={styles.profileBones}>
                <Bone width={72} height={72} round />
                <View style={styles.boneLines}>
                  <Bone width={160} height={14} />
                  <Bone width={110} height={12} />
                </View>
              </View>
            </SkeletonGroup>
            <View style={styles.listBleed}>
              <RowSkeletonList rows={5} label="Loading chats" />
            </View>
          </Animated.View>
        ) : null}

        {phase.kind === 'password' ? (
          <Animated.View key="pw" entering={FadeInDown.duration(motion.screen)} style={styles.gap}>
            <View style={[styles.badge, { backgroundColor: colors.softButtonBg }]}>
              <Icon name="Outline_DownloadMinimalistic" size={32} color={colors.softButtonText} />
            </View>
            <Text variant="20/bold" color="textTitle" accessibilityRole="header">
              We found your backup
            </Text>
            <Text variant="16/regular" color="textMeta">
              {phase.reason === 'google'
                ? 'Enter your backup password to bring back your friends, groups and messages.'
                : 'This backup was made with a different password. Enter the password you used back then.'}
            </Text>
            <FormField
              label={phase.reason === 'google' ? 'Backup password' : 'Previous password'}
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                setError('');
              }}
              secureTextEntry
              autoFocus
              autoComplete="password"
              returnKeyType="go"
              onSubmitEditing={() => void submit()}
              error={error || undefined}
            />
            <GradientButton title="Restore" onPress={() => void submit()} disabled={password.length === 0} />
            <Pressable accessibilityLabel="Skip and start fresh" onPress={() => void skip()} style={styles.skip}>
              <Text variant="16/medium" color="link" align="center">
                Skip and start fresh
              </Text>
            </Pressable>
          </Animated.View>
        ) : null}

        {phase.kind === 'welcome' ? (
          <Animated.View key="ok" entering={FadeInDown.duration(motion.screen)} style={[styles.gap, styles.center]}>
            <Icon name="Bold_CheckCircle" size={64} color={colors.accent} />
            <Text variant="24/bold" color="textTitle" align="center" accessibilityRole="header">
              Welcome back
            </Text>
            <Text variant="16/regular" color="textMeta" align="center">
              {phase.chats === 1 ? '1 chat restored' : `${phase.chats} chats restored`}
            </Text>
          </Animated.View>
        ) : null}
      </ScrollView>
      {!busy ? <AddAccountBar title="Setting up the new account" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: M, paddingTop: metrics.page.contentGap },
  gap: { gap: 16 },
  center: { alignItems: 'center', paddingTop: 80 },
  badge: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  profileBones: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 8 },
  boneLines: { gap: 10 },
  listBleed: { marginHorizontal: -M, marginTop: 8 },
  skip: { paddingVertical: 12 },
});
