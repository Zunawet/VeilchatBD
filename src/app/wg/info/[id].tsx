/** Veilgram contact / group profile (Telegram style). */
import * as Clipboard from 'expo-clipboard';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { hasLockMethod } from '@/auth/lock';
import { useStoresHydrated } from '@/hooks/useHydrated';
import { leaveGroup } from '@/p2p/engine';
import { useChats } from '@/store/chats';
import { useIdentity } from '@/store/identity';
import { COMING_SOON, confirmAction, notice } from '@/utils/notice';
import { placeCall } from '@/calls/start';
import { usePresence } from '@/utils/presence';
import { WgIcon, type WgIconName } from '@/wegram/Icon';
import { useWegram } from '@/wegram/store';
import { F, useWg } from '@/wegram/theme';
import { NavBar, Row, Screen, Section, Tap, WgAvatar } from '@/wegram/ui';
import { Bump, Rise, Swap } from '@/motion/kit';

function Action({ icon, label, onPress }: { icon: WgIconName; label: string; onPress: () => void }) {
  const c = useWg();
  return (
    <Tap accessibilityLabel={label} onPress={onPress} style={[styles.action, { backgroundColor: c.cell }]}>
      <WgIcon name={icon} size={24} color={c.accent} width={1.8} />
      <Text style={[styles.actionLabel, { color: c.accent }]}>{label}</Text>
    </Tap>
  );
}

export default function WegramInfo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useWg();
  const chat = useChats((s) => s.chats.find((ch) => ch.id === id));
  const presence = usePresence(chat);
  const patchChat = useChats((s) => s.patchChat);
  const setMuted = useChats((s) => s.setMuted);
  const removeChat = useChats((s) => s.removeChat);
  const me = useIdentity((s) => s.identity?.publicKey);
  const hydrated = useStoresHydrated();
  if (!chat) return hydrated ? <Redirect href="/wegram/chats" /> : <Screen>{null}</Screen>;

  const group = chat.kind === 'group';
  const status = presence.text;
  const members = group ? (chat.members ?? []) : [];
  const del = () =>
    void confirmAction(group ? 'Delete group?' : 'Delete chat?', `Messages with ${chat.name} are removed from this device. This can’t be undone.`, 'Delete').then((ok) => {
      if (!ok) return;
      removeChat(chat.id);
      useWegram.getState().forget(chat.id);
      router.replace('/wegram/chats');
    });

  return (
    <Screen>
      <NavBar left={{ icon: 'back', label: 'Back', onPress: () => router.back() }} plain />
      <ScrollView contentContainerStyle={styles.content}>
        <Rise from={0.8} dy={0} duration={360} style={styles.hero}>
          <WgAvatar id={chat.id} name={chat.name} size={100} avatar={chat.avatar} group={group} online={group ? undefined : presence.online} />
        </Rise>
        <Rise delay={90} dy={8}>
          <Text style={[styles.name, { color: c.text }]} numberOfLines={2}>{chat.name}</Text>
          <Swap k={status}>
            <Text style={[styles.status, { color: presence.online || chat.typing ? c.accent : c.textSecondary }]}>{status}</Text>
          </Swap>
        </Rise>
        <View style={styles.actions}>
          <Rise i={3} dy={10} style={styles.actionCell}><Action icon="tabChats" label="message" onPress={() => router.back()} /></Rise>
          <Rise i={4} dy={10} style={styles.actionCell}>
            <Bump value={chat.muted}>
              <Action icon={chat.muted ? 'unmute' : 'muted'} label={chat.muted ? 'unmute' : 'mute'} onPress={() => setMuted(chat.id, !chat.muted)} />
            </Bump>
          </Rise>
          <Rise i={5} dy={10} style={styles.actionCell}><Action icon="phone" label="call" onPress={() => void placeCall(chat.id, false)} /></Rise>
          <Rise i={6} dy={10} style={styles.actionCell}><Action icon="video" label="video" onPress={() => void placeCall(chat.id, true)} /></Rise>
        </View>

        <Section i={0} style={styles.first}>
          {!group && chat.email ? <Row label={chat.email} subtitle="email" onPress={() => void Clipboard.setStringAsync(chat.email ?? '')} a11y={`Email ${chat.email}. Copy`} /> : null}
          {!group && chat.phone ? <Row label={chat.phone} subtitle="mobile" /> : null}
          <Row label={`${chat.id.slice(0, 10)}…${chat.id.slice(-6)}`} subtitle={group ? 'group id' : 'Veilgram ID · tap to copy'} onPress={() => void Clipboard.setStringAsync(chat.id).then(() => notice('Copied', 'The ID was copied to the clipboard.'))} last />
        </Section>

        {group ? (
          <Section i={1} header={`${members.length} members`}>
            {members.map((m, i) => (
              <Row
                key={m}
                left={<WgAvatar id={m} name={chat.memberNames?.[m] ?? '?'} size={36} />}
                label={m === me ? 'You' : (chat.memberNames?.[m] ?? 'Member')}
                value={m === chat.admin ? 'admin' : undefined}
                last={i === members.length - 1 && chat.left}
              />
            ))}
            {!chat.left ? <Row label={chat.admin === me ? 'Manage Group' : 'Group Details'} icon="newGroup" tone="accent" onPress={() => router.push({ pathname: '/info/[id]', params: { id: chat.id } })} last /> : null}
          </Section>
        ) : null}

        <Section i={2}>
          <Row label="Shared Media" tile={{ name: 'camera', color: '#007AFF' }} chevron onPress={() => notice(...COMING_SOON.mediaList)} />
          <Row label="Notifications" tile={{ name: 'bell', color: '#FF3B30' }} toggle={{ value: !chat.muted, onChange: (v) => setMuted(chat.id, !v) }} />
          <Row
            label="Lock Chat"
            tile={{ name: 'lock', color: '#8E8E93' }}
            toggle={{ value: !!chat.protected, onChange: (v) => (v && !hasLockMethod() ? router.push('/security') : patchChat(chat.id, { protected: v })) }}
          />
          <Row label="Hide Message Previews" tile={{ name: 'eye', color: '#5856D6' }} toggle={{ value: !!chat.hideHistory, onChange: (v) => patchChat(chat.id, { hideHistory: v }) }} last />
        </Section>

        <Section i={3}>
          {group && !chat.left ? (
            <Row
              label="Leave Group"
              tone="danger"
              onPress={() => void confirmAction('Leave group?', 'You will stop receiving messages from this group.', 'Leave').then((ok) => ok && void leaveGroup(chat.id))}
            />
          ) : null}
          {!group ? <Row label={chat.blocked ? 'Unblock User' : 'Block User'} tone="danger" onPress={() => patchChat(chat.id, { blocked: !chat.blocked })} /> : null}
          {!group || chat.left ? <Row label={group ? 'Delete Group' : 'Delete Chat'} tone="danger" onPress={del} last /> : <Row label="Archive Chat" tone="accent" onPress={() => useWegram.getState().toggleArchive(chat.id)} last />}
        </Section>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  hero: { alignItems: 'center', marginTop: 4 },
  name: { fontFamily: F.semi, fontSize: 24, lineHeight: 30, textAlign: 'center', marginTop: 12, paddingHorizontal: 24 },
  status: { fontFamily: F.regular, fontSize: 15, lineHeight: 20, textAlign: 'center', marginTop: 2 },
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginTop: 18 },
  actionCell: { flex: 1 },
  action: { height: 58, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 3 },
  actionLabel: { fontFamily: F.medium, fontSize: 12 },
  first: { marginTop: 18 },
});
