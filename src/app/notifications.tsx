import { StyleSheet, View } from 'react-native';

import { PageHeader } from '@/components/PageHeader';
import { SettingsSkeleton } from '@/components/motion/Skeleton';
import { SettingDivider, SettingRow } from '@/components/settings/SettingRow';
import { Text } from '@/components/ui/Text';
import { useReveal } from '@/hooks/useHydrated';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';

/**
 * Custom Notification (More_9 row). No dedicated Figma frame — built from the Security_9 title bar
 * and More_9 setting rows.
 */
export default function NotificationsScreen() {
  const { colors } = useTheme();
  const muteAll = useSettings((s) => s.muteAll);
  const notif = useSettings((s) => s.notif);
  const setNotif = useSettings((s) => s.setNotif);
  const set = useSettings((s) => s.set);
  const ready = useReveal('notifications');
  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <PageHeader title="Custom Notification" />
      {!ready ? (
        <View style={styles.rows}>
          <SettingsSkeleton rows={6} label="Loading notification settings" />
        </View>
      ) : (
      <View style={styles.rows}>
        <SettingRow i={0} icon="Outline_VolumeLoud" label="Mute Notification" toggle={{ value: muteAll, onChange: (v) => set('muteAll', v) }} />
        <SettingDivider i={1} />
        <SettingRow i={2} icon="Outline_ChatRoundDots" label="Message Notification" toggle={{ value: notif.messages && !muteAll, onChange: (v) => setNotif({ messages: v }) }} />
        <SettingRow i={3} icon="Outline_UsersGroupTwoRounded" label="Group Notification" toggle={{ value: notif.groups && !muteAll, onChange: (v) => setNotif({ groups: v }) }} />
        <SettingRow i={4} icon="Outline_Eye" label="Show Message Preview" toggle={{ value: notif.preview, onChange: (v) => setNotif({ preview: v }) }} />
        <SettingRow i={5} icon="Outline_Bell" label="Sound" toggle={{ value: notif.sound && !muteAll, onChange: (v) => setNotif({ sound: v }) }} />
        <SettingRow i={6} icon="Outline_Phone" label="Vibrate" toggle={{ value: notif.vibrate && !muteAll, onChange: (v) => setNotif({ vibrate: v }) }} />
        {muteAll ? (
          <Text variant="16/regular" color="textMeta" style={styles.note} accessibilityLiveRegion="polite">
            All notifications are muted. Turn off Mute Notification to choose individual alerts.
          </Text>
        ) : null}
      </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { marginTop: metrics.page.contentGap, gap: metrics.settings.gap },
  note: { marginHorizontal: metrics.frame.margin },
});
