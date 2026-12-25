/** Figma "Telegram Data and Storage": storage usage, network, backup, saved messages. */
import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView } from 'react-native';

import { useConnection } from '@/hooks/useConnection';
import { useChats } from '@/store/chats';
import { confirmAction } from '@/utils/notice';
import { useWegram } from '@/wegram/store';
import { NavBar, Row, Screen, Section } from '@/wegram/ui';

function size(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function WegramData() {
  const chats = useChats((s) => s.chats);
  const messages = useChats((s) => s.messages);
  const saved = useWegram((s) => s.saved);
  const connection = useConnection();
  const stats = useMemo(() => {
    let count = 0;
    let bytes = 0;
    for (const list of Object.values(messages)) {
      count += list.length;
      for (const m of list) bytes += (m.text?.length ?? 0) * 2 + 120;
    }
    return { count, bytes };
  }, [messages]);
  const groups = chats.filter((c) => c.kind === 'group').length;
  return (
    <Screen>
      <NavBar title="Data and Storage" left={{ icon: 'back', label: 'Back', onPress: () => router.back() }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Section i={0} header="Storage usage" footer="Messages are stored encrypted on this device only.">
          <Row label="Messages" value={`${stats.count}`} />
          <Row label="Local Storage" value={size(stats.bytes)} />
          <Row label="Chats" value={`${chats.length - groups}`} />
          <Row label="Groups" value={`${groups}`} />
          <Row label="Saved Messages" value={`${saved.length}`} last />
        </Section>
        <Section i={1} header="Network">
          <Row label="Connection" value={connection === 'online' ? 'Connected' : connection === 'offline' ? 'Offline' : 'Connecting…'} last />
        </Section>
        <Section i={2} header="Backup" footer="Back up friends, groups and messages to your account so they come back after reinstalling.">
          <Row label="Chat Backup" chevron onPress={() => router.push('/backup')} last />
        </Section>
        <Section i={3}>
          <Row
            label="Clear Saved Messages"
            tone="danger"
            last
            onPress={() => void confirmAction('Clear Saved Messages?', 'All saved messages are removed from this device.', 'Clear').then((ok) => ok && useWegram.setState({ saved: [] }))}
          />
        </Section>
      </ScrollView>
    </Screen>
  );
}
