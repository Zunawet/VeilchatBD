import { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { getAccount, PASSWORD_MIN } from '@/auth/account';
import { backupNow, hasBackupPassword, setBackupPassword, useBackup, type CloudState, type RelayState } from '@/backup/manager';
import { PageHeader } from '@/components/PageHeader';
import { Icon, type IconName } from '@/components/icons/Icon';
import { Bone, SkeletonGroup } from '@/components/motion/Skeleton';
import { SettingRow } from '@/components/settings/SettingRow';
import { GradientButton } from '@/components/ui/Buttons';
import { FormField } from '@/components/ui/FormField';
import { PillButtons } from '@/components/ui/PillButtons';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { useFrameInsets } from '@/hooks/useInsets';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { radius } from '@/theme/tokens';
import { formatDayLabel, formatTime } from '@/utils/format';

const M = metrics.frame.margin;

const subscribeHydration = (cb: () => void) => useBackup.persist.onFinishHydration(cb);
const hydrated = () => useBackup.persist.hasHydrated();

const when = (ts: number | null) => (ts ? `${formatDayLabel(ts)}, ${formatTime(ts)}` : '');

function cloudLine(s: CloudState, at: number | null): { text: string; tone: 'ok' | 'warn' | 'muted' } {
  if (s === 'ok') return { text: `Last backup: ${when(at)}`, tone: 'ok' };
  if (s === 'unavailable') return { text: 'Not available yet — the Firebase database is turned off for this app', tone: 'warn' };
  if (s === 'error') return { text: at ? `Last try failed · last good backup ${when(at)}` : 'Last try failed — check your internet', tone: 'warn' };
  return { text: 'Not backed up yet', tone: 'muted' };
}

function relayLine(s: RelayState, at: number | null, kept: number | null, total: number | null): { text: string; tone: 'ok' | 'warn' | 'muted' } {
  if (s === 'ok') {
    const part = kept !== null && total !== null && kept < total ? ` · newest ${kept} of ${total} messages` : '';
    return { text: `Last backup: ${when(at)}${part}`, tone: 'ok' };
  }
  if (s === 'nokey') return { text: 'Set a backup password to turn this on', tone: 'warn' };
  if (s === 'error') return { text: 'Last try failed — check your internet', tone: 'warn' };
  return { text: 'Not backed up yet', tone: 'muted' };
}

/**
 * Chat Backup (NOT in Figma — built from the Security / Profile components).
 * Shows where the account is backed up, lets the user back up now and set the password that
 * protects the end-to-end encrypted relay copy.
 */
export default function BackupScreen() {
  const { colors } = useTheme();
  const { bottom } = useFrameInsets();
  const ready = useSyncExternalStore(subscribeHydration, hydrated, hydrated);
  const s = useBackup();
  const [hasPw, setHasPw] = useState<boolean | null>(null);
  const [provider, setProvider] = useState<'password' | 'google' | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    void hasBackupPassword().then(setHasPw);
    void getAccount()
      ?.current()
      .then((u) => setProvider(u?.provider ?? null))
      .catch(() => setProvider(null));
  }, [s.relayState]);

  const cloud = cloudLine(s.cloudState, s.cloudAt);
  const relay = relayLine(s.relayState, s.relayAt, s.relayMessages, s.totalMessages);
  const loading = !ready || hasPw === null;

  const now = async () => {
    await backupNow();
    const st = useBackup.getState();
    AccessibilityInfo.announceForAccessibility(st.cloudState === 'ok' || st.relayState === 'ok' ? 'Backup finished' : 'Backup didn’t finish');
  };

  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <PageHeader title="Chat Backup" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottom + metrics.page.bottomPad }]}>
        <Text variant="16/regular" color="textMeta">
          Your chat identity, friends, groups and messages are backed up to your account, so they come back when you log in on a new or reinstalled phone.
        </Text>

        {loading ? (
          <SkeletonGroup label="Loading backup status">
            <View style={styles.cards}>
              {[0, 1].map((i) => (
                <View key={i} style={[styles.card, { borderColor: colors.fieldBorder }]}>
                  <Bone width={40} height={40} round />
                  <View style={styles.cardText}>
                    <Bone width={150} height={14} />
                    <Bone width={220} height={12} />
                  </View>
                </View>
              ))}
            </View>
          </SkeletonGroup>
        ) : (
          <Animated.View entering={FadeIn} style={styles.cards}>
            <StatusCard icon="Outline_Layers" title="Firebase cloud" subtitle="Everything, restored automatically" line={cloud} />
            <StatusCard
              icon="Outline_Password"
              title="Chat servers · end-to-end encrypted"
              subtitle={provider === 'password' ? 'Locked with your login password (or your backup password)' : 'Locked with your backup password'}
              line={relay}
            />
          </Animated.View>
        )}

        <GradientButton title={s.running ? 'Backing Up…' : 'Back Up Now'} loading={s.running} onPress={() => void now()} labelVariant="20/bold" />

        <View style={styles.rows}>
          <SettingRow
            icon="Outline_Password"
            label={hasPw ? 'Change Backup Password' : 'Set Backup Password'}
            hint="Protects the encrypted copy on the chat servers"
            onPress={() => setEditing(true)}
          />
        </View>
        <Text variant="14/regular" color="textMeta">
          {provider === 'google'
            ? 'You sign in with Google, so the encrypted copy needs its own password. You’ll be asked for it only if the Firebase backup isn’t available.'
            : 'Forgot the password? The Firebase backup still restores everything just by logging in.'}
        </Text>
      </ScrollView>

      <PasswordSheet visible={editing} onClose={() => setEditing(false)} onSaved={() => setHasPw(true)} />
    </View>
  );
}

function StatusCard({ icon, title, subtitle, line }: { icon: IconName; title: string; subtitle: string; line: { text: string; tone: 'ok' | 'warn' | 'muted' } }) {
  const { colors } = useTheme();
  const tone = line.tone === 'ok' ? colors.accent : line.tone === 'warn' ? colors.errorText : colors.textMeta;
  return (
    <View style={[styles.card, { borderColor: colors.fieldBorder }]} accessible accessibilityLabel={`${title}. ${line.text}`}>
      <View style={[styles.cardIcon, { backgroundColor: colors.softButtonBg }]}>
        <Icon name={icon} size={20} color={colors.softButtonText} />
      </View>
      <View style={styles.cardText}>
        <Text variant="16/medium" color="textPrimary">
          {title}
        </Text>
        <Text variant="14/regular" color="textMeta">
          {subtitle}
        </Text>
        <View style={styles.statusRow}>
          <Icon name={line.tone === 'ok' ? 'Bold_CheckCircle' : 'Outline_DangerCircle'} size={16} color={tone} />
          <Text variant="14/medium" style={[styles.statusText, { color: tone }]}>
            {line.text}
          </Text>
        </View>
      </View>
    </View>
  );
}

function PasswordSheet({ visible, onClose, onSaved }: { visible: boolean; onClose: () => void; onSaved: () => void }) {
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const short = pw.length > 0 && pw.length < PASSWORD_MIN;
  const mismatch = again.length > 0 && again !== pw;
  const invalid = pw.length < PASSWORD_MIN || again !== pw;

  const close = () => {
    setPw('');
    setAgain('');
    setError('');
    onClose();
  };

  const save = async () => {
    if (invalid || busy) return;
    setBusy(true);
    const ok = await setBackupPassword(pw).catch(() => false);
    setBusy(false);
    if (ok) {
      onSaved();
      AccessibilityInfo.announceForAccessibility('Backup password saved');
      close();
    } else setError('Saved, but the backup didn’t upload. It will retry automatically.');
  };

  return (
    <Sheet visible={visible} title="Backup Password" onClose={close}>
      <View style={styles.sheet}>
        <FormField inSheet label="New backup password" value={pw} onChangeText={setPw} secureTextEntry autoComplete="new-password" error={short ? `Use at least ${PASSWORD_MIN} characters` : undefined} />
        <FormField
          inSheet
          label="Repeat password"
          value={again}
          onChangeText={setAgain}
          secureTextEntry
          autoComplete="new-password"
          error={mismatch ? 'Passwords don’t match' : error || undefined}
          onSubmitEditing={() => void save()}
        />
        <PillButtons cancel="Cancel" confirm="Save" onCancel={close} onConfirm={() => void save()} disabled={invalid} busy={busy} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: M, paddingTop: metrics.page.contentGap, gap: 24 },
  cards: { gap: 12 },
  card: { flexDirection: 'row', gap: 12, padding: 16, borderWidth: 1, borderRadius: radius.md },
  cardIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  cardText: { flex: 1, gap: 4 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  statusText: { flex: 1 },
  rows: { marginHorizontal: -M },
  sheet: { gap: 16 },
});
