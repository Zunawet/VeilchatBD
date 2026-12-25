import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useChats, type ChatPreview } from '@/store/chats';
import { usePresence } from '@/utils/presence';
import { useSettings } from '@/store/settings';
import { WgIcon, type WgIconName } from '@/wegram/Icon';
import { openChat } from '@/wegram/ChatList';
import { shareInvite } from '@/wegram/share';
import { F, useWg } from '@/wegram/theme';
import { EmptyState, HAIR, NavBar, Screen, SearchField, Tap, WgAvatar } from '@/wegram/ui';
import { Rise } from '@/motion/kit';

function ActionRow({ icon, label, onPress }: { icon: WgIconName; label: string; onPress: () => void }) {
  const c = useWg();
  return (
    <Tap accessibilityLabel={label} onPress={onPress} highlight={c.cellPressed} style={styles.action}>
      <View style={styles.actionIcon}>
        <WgIcon name={icon} size={26} color={c.accent} />
      </View>
      <Text style={[styles.actionText, { color: c.accent }]}>{label}</Text>
      <View style={[styles.sep, { left: 64, backgroundColor: c.sep }]} />
    </Tap>
  );
}

function ContactRow({ chat }: { chat: ChatPreview }) {
  const c = useWg();
  const { text: status, online } = usePresence(chat);
  return (
    <Tap accessibilityLabel={`${chat.name}, ${status}`} onPress={() => openChat(chat.id)} onLongPress={() => router.push({ pathname: '/wg/info/[id]', params: { id: chat.id } })} highlight={c.cellPressed} style={styles.contact}>
      <WgAvatar id={chat.id} name={chat.name} size={40} avatar={chat.avatar} online={online} />
      <View style={styles.contactBody}>
        <Text numberOfLines={1} style={[styles.name, { color: c.text }]}>{chat.name}</Text>
        <Text numberOfLines={1} style={[styles.status, { color: online ? c.accent : c.textSecondary }]}>{status}</Text>
      </View>
      <View style={[styles.sep, { left: 64, backgroundColor: c.sep }]} />
    </Tap>
  );
}

/** Figma "Telegram Contacts": Find People · Invite Friends · contacts sorted by last seen. */
export default function WegramContacts() {
  const c = useWg();
  const chats = useChats((s) => s.chats);
  const [q, setQ] = useState('');
  const [sortByName, setSortByName] = useState(false);
  const share = useSettings((s) => s.showOnline);
  const contacts = useMemo(() => {
    const qq = q.trim().toLowerCase();
    const list = chats.filter((ch) => ch.kind !== 'group' && !ch.blocked && (!qq || ch.name.toLowerCase().includes(qq) || (ch.email ?? '').toLowerCase().includes(qq)));
    const rank = (ch: ChatPreview) => (share && ch.presence === 'online' ? Number.MAX_SAFE_INTEGER : (ch.lastSeen ?? 0));
    return [...list].sort((a, b) => (sortByName ? a.name.localeCompare(b.name) : rank(b) - rank(a)));
  }, [chats, q, sortByName, share]);
  // first paint only: rows slide in one after another (not on scroll / recycle)
  const intro = useRef(true);
  useEffect(() => {
    const t = setTimeout(() => (intro.current = false), 900);
    return () => clearTimeout(t);
  }, []);

  return (
    <Screen list>
      <NavBar
        title="Contacts"
        left={{ label: sortByName ? 'By Name' : 'Sort', onPress: () => setSortByName((v) => !v), a11y: sortByName ? 'Sorted by name. Sort by last seen' : 'Sorted by last seen. Sort by name' }}
        right={{ icon: 'plus', a11y: 'Add Contact', onPress: () => router.push('/wg/new') }}>
        <SearchField value={q} onChangeText={setQ} />
      </NavBar>
      <FlashList
        data={contacts}
        keyExtractor={(ch) => ch.id}
        renderItem={({ item, index }) => (intro.current && index < 12 ? <Rise i={index + 3} dx={-12} dy={0}><ContactRow chat={item} /></Rise> : <ContactRow chat={item} />)}
        ListHeaderComponent={
          q ? null : (
            <View>
              <Rise i={0} dx={-12} dy={0}><ActionRow icon="search" label="Find People by Email" onPress={() => router.push('/wg/new')} /></Rise>
              <Rise i={1} dx={-12} dy={0}><ActionRow icon="addPerson" label="Invite Friends" onPress={() => void shareInvite()} /></Rise>
              <Rise i={2} dx={-12} dy={0}><ActionRow icon="newGroup" label="New Group" onPress={() => router.push('/create-group')} /></Rise>
              {contacts.length ? <View style={[styles.header, { backgroundColor: c.scheme === 'dark' ? '#1C1C1D' : '#F7F7F7' }]}><Text style={[styles.headerText, { color: c.textSecondary }]}>{sortByName ? 'SORTED BY NAME' : 'SORTED BY LAST SEEN TIME'}</Text></View> : null}
            </View>
          )
        }
        ListEmptyComponent={q ? <Text style={[styles.none, { color: c.textSecondary }]}>No contacts match “{q}”</Text> : <EmptyState icon="tabContacts" title="No contacts yet" text="Find friends by their email or invite them with your link." />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  action: { height: 46, flexDirection: 'row', alignItems: 'center', paddingLeft: 14 },
  actionIcon: { width: 40, alignItems: 'center', marginRight: 10 },
  actionText: { fontFamily: F.regular, fontSize: 17 },
  header: { paddingHorizontal: 16, paddingVertical: 5 },
  headerText: { fontFamily: F.medium, fontSize: 13 },
  contact: { height: 56, flexDirection: 'row', alignItems: 'center', paddingLeft: 14 },
  contactBody: { flex: 1, marginLeft: 10, paddingRight: 12 },
  name: { fontFamily: F.medium, fontSize: 17, lineHeight: 21 },
  status: { fontFamily: F.regular, fontSize: 14, lineHeight: 18 },
  sep: { position: 'absolute', right: 0, bottom: 0, height: HAIR },
  none: { fontFamily: F.regular, fontSize: 15, textAlign: 'center', paddingTop: 40 },
});
