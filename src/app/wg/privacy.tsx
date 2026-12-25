/** Figma "Telegram Privacy and Security": blocked users, passcode, previews, encryption. */
import { router } from 'expo-router';
import { ScrollView } from 'react-native';

import { setShowOnline } from '@/p2p/engine';
import { useChats } from '@/store/chats';
import { useSettings } from '@/store/settings';
import { TILE } from '@/wegram/theme';
import { NavBar, Row, Screen, Section, WgAvatar } from '@/wegram/ui';

export default function WegramPrivacy() {
  const chats = useChats((s) => s.chats);
  const patchChat = useChats((s) => s.patchChat);
  const security = useSettings((s) => s.security);
  const hideHistory = useSettings((s) => s.hideHistory);
  const showOnline = useSettings((s) => s.showOnline);
  const set = useSettings((s) => s.set);
  const blocked = chats.filter((ch) => ch.blocked);
  const locked = chats.filter((ch) => ch.protected).length;
  return (
    <Screen>
      <NavBar title="Privacy and Security" left={{ icon: 'back', label: 'Back', onPress: () => router.back() }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Section i={0}>
          <Row label="Blocked Users" tile={{ name: 'block', color: TILE.red }} value={String(blocked.length)} />
          <Row label="Passcode & Biometrics" tile={{ name: 'key', color: TILE.green }} value={security.enabled ? 'On' : 'Off'} chevron onPress={() => router.push('/security')} />
          <Row label="Locked Chats" tile={{ name: 'lock', color: TILE.orange }} value={String(locked)} last />
        </Section>
        {blocked.length ? (
          <Section i={1} header="Blocked" footer="Blocked users can’t send you messages. Tap to unblock.">
            {blocked.map((ch, i) => (
              <Row key={ch.id} left={<WgAvatar id={ch.id} name={ch.name} size={36} avatar={ch.avatar} />} label={ch.name} value="Unblock" onPress={() => patchChat(ch.id, { blocked: false })} last={i === blocked.length - 1} />
            ))}
          </Section>
        ) : null}
        <Section i={2} header="Privacy" footer={showOnline ? 'Contacts see when you’re online and when you were last seen. Hide Message Previews hides message text in the chat list.' : 'Nobody sees when you’re online or last seen — and you won’t see theirs. Hide Message Previews hides message text in the chat list.'}>
          <Row label="Last Seen & Online" toggle={{ value: showOnline, onChange: setShowOnline }} />
          <Row label="Hide Message Previews" toggle={{ value: hideHistory, onChange: (v) => set('hideHistory', v) }} last />
        </Section>
        <Section i={3} header="Encryption" footer="Every message is end-to-end encrypted and sent peer-to-peer. Your keys never leave this device.">
          <Row label="End-to-End Encryption" value="Always On" />
          <Row label="Chat Backup" value="Encrypted" chevron onPress={() => router.push('/backup')} last />
        </Section>
      </ScrollView>
    </Screen>
  );
}
