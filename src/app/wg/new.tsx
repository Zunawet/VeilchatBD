/** New Message (Telegram compose): find people by email / invite link, New Group, contacts A–Z. */
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text } from 'react-native';

import { lookupEmail, type DirectoryHit } from '@/p2p/directory';
import { addFriend } from '@/p2p/engine';
import { parseInvite } from '@/p2p/invite';
import { useChats } from '@/store/chats';
import { useIdentity } from '@/store/identity';
import { isEmail, normalizeEmail } from '@/utils/email';
import { presenceText } from '@/wegram/format';
import { useSettings } from '@/store/settings';
import { shareInvite } from '@/wegram/share';
import { F, useWg } from '@/wegram/theme';
import { NavBar, Row, Screen, SearchField, Section, WgAvatar } from '@/wegram/ui';
import { Rise } from '@/motion/kit';

function openChat(id: string) {
  router.replace({ pathname: '/wg/chat/[id]', params: { id } });
}

export default function WegramNewMessage() {
  const c = useWg();
  const share = useSettings((s) => s.showOnline);
  const chats = useChats((s) => s.chats);
  const me = useIdentity((s) => s.identity);
  const [query, setQuery] = useState('');
  const [answer, setAnswer] = useState<{ q: string; hits: DirectoryHit[] } | null>(null);
  const q = normalizeEmail(query.trim());
  const wantLookup = isEmail(q) && q !== me?.email;
  const searching = wantLookup && answer?.q !== q;

  useEffect(() => {
    if (!wantLookup) return;
    let alive = true;
    void lookupEmail(q).then((hits) => alive && setAnswer({ q, hits: hits.filter((h) => h.peerId !== me?.publicKey) }));
    return () => {
      alive = false;
    };
  }, [q, wantLookup, me?.publicKey]);

  const contacts = useMemo(() => {
    const t = query.trim().toLowerCase();
    return chats.filter((ch) => ch.kind !== 'group' && (!t || ch.name.toLowerCase().includes(t) || (ch.email ?? '').includes(t))).sort((a, b) => a.name.localeCompare(b.name));
  }, [chats, query]);

  const onChange = (v: string) => {
    const invite = parseInvite(v);
    if (invite && invite.peerId !== me?.publicKey) {
      const known = chats.some((ch) => ch.id === invite.peerId);
      void (known ? Promise.resolve() : addFriend(invite.peerId, invite.name)).then(() => openChat(invite.peerId));
      return;
    }
    setQuery(v);
  };
  const pick = async (h: DirectoryHit) => {
    if (!chats.some((ch) => ch.id === h.peerId)) await addFriend(h.peerId, h.name || undefined);
    openChat(h.peerId);
  };
  const hits = wantLookup && answer?.q === q ? answer.hits : [];

  return (
    <Screen>
      <NavBar title="New Message" left={{ label: 'Cancel', onPress: () => router.back() }}>
        <SearchField value={query} onChangeText={onChange} placeholder="Email or invite link" autoFocus noCancel />
      </NavBar>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {!query ? (
          <Section i={0} style={styles.first}>
            <Row label="New Group" icon="newGroup" tone="accent" onPress={() => router.push('/create-group')} />
            <Row label="Invite Friends" icon="addPerson" tone="accent" onPress={() => void shareInvite()} last />
          </Section>
        ) : null}
        {wantLookup ? (
          <Section i={1} header="Global search" style={styles.first}>
            {searching ? (
              <Rise dy={4} duration={200} style={styles.searching}>
                <ActivityIndicator color={c.accent} />
                <Text style={[styles.hint, { color: c.textSecondary }]}>Looking up {q}…</Text>
              </Rise>
            ) : hits.length ? (
              hits.map((h, i) => (
                <Rise key={h.peerId} i={i} dx={-12} dy={0}>
                  <Row left={<WgAvatar id={h.peerId} name={h.name || h.email} size={40} />} label={h.name || h.email} subtitle={h.verified ? `${h.email} · verified` : h.email} onPress={() => void pick(h)} last={i === hits.length - 1} />
                </Rise>
              ))
            ) : (
              <Rise dy={6}>
                <Row label="No Veilchat user with this email yet" subtitle="New accounts appear about an hour after their first sign-in. Or send your invite link." last />
              </Rise>
            )}
          </Section>
        ) : query && !contacts.length ? (
          <Text style={[styles.hint, styles.pad, { color: c.textSecondary }]}>Type a full email address to search everyone, or paste an invite link.</Text>
        ) : null}
        {contacts.length ? (
          <Section i={2} header={query ? 'Contacts' : 'Sorted by name'}>
            {contacts.map((ch, i) => (
              <Row key={ch.id} left={<WgAvatar id={ch.id} name={ch.name} size={40} avatar={ch.avatar} online={ch.presence === 'online'} />} label={ch.name} subtitle={share ? presenceText(ch) : 'last seen recently'} onPress={() => openChat(ch.id)} last={i === contacts.length - 1} />
            ))}
          </Section>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  first: { marginTop: 18 },
  searching: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  hint: { fontFamily: F.regular, fontSize: 14 },
  pad: { padding: 20, textAlign: 'center' },
});
