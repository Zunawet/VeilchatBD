/** Figma "Telegram Notifications": message / group notifications, previews, sound, in-app. */
import { router } from 'expo-router';
import { ScrollView } from 'react-native';

import { useBgCalls } from '@/calls/useBgCalls';
import { useSettings } from '@/store/settings';
import { confirmAction } from '@/utils/notice';
import { NavBar, Row, Screen, Section } from '@/wegram/ui';

export default function WegramNotifications() {
  const notif = useSettings((s) => s.notif);
  const setNotif = useSettings((s) => s.setNotif);
  const muteAll = useSettings((s) => s.muteAll);
  const set = useSettings((s) => s.set);
  const bg = useBgCalls();
  return (
    <Screen>
      <NavBar title="Notifications" left={{ icon: 'back', label: 'Back', onPress: () => router.back() }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Section i={0} header="All notifications" footer="Turn this off to silence every chat at once. Individual chats can also be muted from their profile.">
          <Row label="All Notifications" toggle={{ value: !muteAll, onChange: (v) => set('muteAll', !v) }} last />
        </Section>
        {bg.supported ? (
          <Section i={0} header="Calls" footer={bg.on ? 'Calls ring even when Veilgram is closed. A small permanent notification shows while this is on.' : 'Calls only ring while the app is open.'}>
            <Row label="Always Ring" toggle={{ value: bg.on, onChange: bg.toggle }} last={!bg.on || bg.batteryOk} />
            {bg.on && !bg.batteryOk ? <Row label="Allow Background Activity" tone="accent" onPress={bg.fixBattery} last /> : null}
          </Section>
        ) : null}
        <Section i={1} header="Message notifications" footer="Notifications for private chats.">
          <Row label="Show Notifications" toggle={{ value: notif.messages, onChange: (v) => setNotif({ messages: v }), disabled: muteAll }} />
          <Row label="Message Preview" toggle={{ value: notif.preview, onChange: (v) => setNotif({ preview: v }), disabled: muteAll }} last />
        </Section>
        <Section i={2} header="Group notifications" footer="Notifications for groups.">
          <Row label="Show Notifications" toggle={{ value: notif.groups, onChange: (v) => setNotif({ groups: v }), disabled: muteAll }} last />
        </Section>
        <Section i={3} header="In-app notifications">
          <Row label="In-App Sounds" toggle={{ value: notif.sound, onChange: (v) => setNotif({ sound: v }) }} />
          <Row label="In-App Vibrate" toggle={{ value: notif.vibrate, onChange: (v) => setNotif({ vibrate: v }) }} last />
        </Section>
        <Section i={4} footer="Undo all custom notification settings for all your contacts and groups.">
          <Row
            label="Reset All Notifications"
            tone="danger"
            last
            onPress={() =>
              void confirmAction('Reset notifications?', 'All notification settings go back to their defaults.', 'Reset').then((ok) => {
                if (!ok) return;
                set('muteAll', false);
                setNotif({ messages: true, groups: true, preview: true, sound: true, vibrate: true });
              })
            }
          />
        </Section>
      </ScrollView>
    </Screen>
  );
}
