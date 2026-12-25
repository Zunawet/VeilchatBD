import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { TabHeader } from '@/components/TabHeader';
import { Icon, type IconName } from '@/components/icons/Icon';
import { ProfileSkeleton } from '@/components/motion/Skeleton';
import { EditProfileSheet } from '@/components/profile/EditProfileSheet';
import { Avatar } from '@/components/ui/Avatar';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { askLogoutCurrent, useAccountList } from '@/accounts/actions';
import { accountBadge } from '@/accounts/store';
import { AccountSwitcher } from '@/components/accounts/AccountSwitcher';
import { Sheet } from '@/components/ui/Sheet';
import { useReveal } from '@/hooks/useHydrated';
import { useIdentity } from '@/store/identity';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { radius } from '@/theme/tokens';
import { formatBirthday } from '@/utils/date';
import { pickAvatar, setAvatar } from '@/utils/avatar';
import { notice } from '@/utils/notice';
import { Bump, Presence, Rise, Swap } from '@/motion/kit';
import { formatPhoneDisplay } from '@/utils/phone';

const P = metrics.profile;

/** Frames: Profile_8 (light) / Profile_19 (dark) + Profile _ Edit sheet. */
export default function ProfileScreen() {
  const { colors } = useTheme();
  const me = useIdentity((s) => s.identity);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const { list, active, signedIn } = useAccountList();
  const waiting = list.reduce((n, a) => (a.slot !== active && a.signedIn ? n + accountBadge(a) : n), 0);
  const ready = useReveal('profile') && !!me;

  const rows: { key: string; value: string }[] = [
    { key: 'Phone', value: me?.phone ? formatPhoneDisplay(me.phone) : '' },
    { key: 'Gender', value: me?.gender ?? '' },
    { key: 'Birthday', value: formatBirthday(me?.birthday) },
    { key: 'Email', value: me?.email ?? '' },
  ];

  const copy = async (key: string, value: string) => {
    await Clipboard.setStringAsync(value);
    setCopied(key);
    AccessibilityInfo.announceForAccessibility(`${key} copied`);
    setTimeout(() => setCopied((k) => (k === key ? null : k)), motion.toast);
  };

  const pickPhoto = async () => {
    const r = await pickAvatar();
    if (r === 'error') notice('Couldn’t use that photo', 'Please pick a different image.');
    else if (r) setAvatar(r);
  };

  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <TabHeader />
      {!ready ? (
        <View style={styles.content}>
          <ProfileSkeleton avatar={P.avatar} />
        </View>
      ) : (
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Rise from={0.86} dy={0} duration={360} style={styles.avatar}>
          <Swap k={me?.avatar ?? 'none'} dy={0}>
            <Avatar uri={me?.avatar} name={me?.displayName ?? ''} size={P.avatar} />
          </Swap>
          <Rise from={0.4} dy={0} delay={220} duration={260} style={styles.edit}>
            <Pressable accessibilityLabel="Change profile photo" haptic feedback="chip" onPress={() => void pickPhoto()} style={[styles.editBtn, { backgroundColor: colors.solidButtonBg }]}>
              <Icon name="Bold_Pen" size={P.editIcon} color={colors.onPrimary} />
            </Pressable>
          </Rise>
        </Rise>

        <Rise delay={80} dy={8}>
          <Swap k={me?.displayName ?? ''}>
            <Text variant="22/semiBold" align="center" numberOfLines={1} accessibilityRole="header" style={styles.name}>
              {me?.displayName}
            </Text>
          </Swap>
        </Rise>

        <View style={styles.rows}>
          {rows.map((r, i) => (
            <Rise key={r.key} i={i + 3} dx={-10} dy={0} style={styles.row}>
              <Text variant="18/regular" color="textMeta">
                {r.key} :
              </Text>
              <Text variant="18/regular" color={r.value ? 'textPrimary' : 'textMuted'} numberOfLines={1} style={styles.value}>
                {r.value || 'Not set'}
              </Text>
              {r.value ? (
                <Pressable accessibilityLabel={`Copy ${r.key.toLowerCase()}`} feedback="chip" hitSlop={8} onPress={() => void copy(r.key, r.value)} style={styles.copy}>
                  <Animated.View key={copied === r.key ? 'ok' : 'copy'} entering={FadeIn.duration(motion.popup)}>
                    <Icon name={copied === r.key ? 'Outline_CheckCircle' : 'Outline_Copy'} size={P.copy} color={copied === r.key ? colors.accent : colors.icon} />
                  </Animated.View>
                </Pressable>
              ) : null}
            </Rise>
          ))}
        </View>

        <Rise i={8} dy={12} style={styles.buttons}>
          <ProfileButton icon="Outline_Pen" label="Edit Profile" bg={colors.solidButtonBg} fg={colors.onPrimary} onPress={() => setEditing(true)} />
          <ProfileButton
            icon="Outline_UsersGroupTwoRounded"
            label={`Switch Account · ${Math.max(1, signedIn)}`}
            bg={colors.softButtonBg}
            fg={colors.softButtonText}
            badge={waiting}
            onPress={() => setAccountsOpen(true)}
            testID="profile-switch-account"
          />
          <ProfileButton icon="Outline_Logout3" label="Logout" bg={colors.dangerSoftBg} fg={colors.dangerSoftText} onPress={() => void askLogoutCurrent()} />
        </Rise>
      </ScrollView>
      )}
      <EditProfileSheet visible={editing} onClose={() => setEditing(false)} />
      <Sheet visible={accountsOpen} title="Accounts" onClose={() => setAccountsOpen(false)}>
        <View style={styles.sheet}>
          <AccountSwitcher onDone={() => setAccountsOpen(false)} />
        </View>
      </Sheet>
    </View>
  );
}

function ProfileButton({ icon, label, bg, fg, onPress, disabled, badge = 0, testID }: { icon: IconName; label: string; bg: string; fg: string; onPress: () => void; disabled?: boolean; badge?: number; testID?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityLabel={label} accessibilityHint={badge ? `${badge} new messages in other accounts` : undefined} haptic disabled={disabled} onPress={onPress} style={[styles.button, { backgroundColor: bg }]} testID={testID}>
      <Icon name={icon} size={P.button.icon} color={fg} />
      <Text variant="18/medium" style={[styles.buttonLabel, { color: fg }]}>
        {label}
      </Text>
      <Presence show={badge > 0} style={styles.buttonBadge}>
        <Bump value={badge}>
          <View style={[styles.badge, { backgroundColor: colors.badgeBg }]}>
            <Text variant="12/semiBold" color="badgeText">
              {badge > 99 ? '99+' : badge}
            </Text>
          </View>
        </Bump>
      </Presence>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: P.avatarTop, paddingBottom: metrics.page.bottomPad, paddingHorizontal: metrics.frame.margin },
  avatar: { alignSelf: 'center', width: P.avatar, height: P.avatar },
  edit: { position: 'absolute', top: 0, right: 0, width: P.edit, height: P.edit },
  editBtn: { width: P.edit, height: P.edit, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  name: { marginTop: P.nameGap },
  rows: { marginTop: P.rowsGap, gap: P.rowGap },
  row: { height: P.row, flexDirection: 'row', alignItems: 'center' },
  value: { flex: 1, marginLeft: P.labelGap },
  copy: { marginLeft: P.keyGap },
  buttons: { marginTop: P.buttonsGap, gap: P.button.gap },
  button: { height: P.button.height, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { marginLeft: P.button.iconGap },
  buttonBadge: { position: 'absolute', right: 14 },
  badge: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  sheet: { paddingTop: 4, paddingBottom: 16 },
});
