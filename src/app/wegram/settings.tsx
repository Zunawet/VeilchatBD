import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { askLogoutCurrent } from '@/accounts/actions';
import { useChats } from '@/store/chats';
import { useIdentity } from '@/store/identity';
import { useSettings } from '@/store/settings';
import { Rise } from '@/motion/kit';
import { AccountsSection } from '@/wegram/AccountsSection';
import { SwitchToWechatCard } from '@/wegram/SwitchCard';
import { shareInvite } from '@/wegram/share';
import { useCheckUpdates } from '@/update/useCheckUpdates';
import { useWegram } from '@/wegram/store';
import { F, TILE, useWg } from '@/wegram/theme';
import { HAIR, NavBar, Row, Screen, SearchField, Section, Tap, WgAvatar, type RowProps } from '@/wegram/ui';

const VERSION = Constants.expoConfig?.version ?? '';

/** Figma "Telegram Settings". */
export default function WegramSettings() {
  const c = useWg();
  const me = useIdentity((s) => s.identity);
  const savedCount = useWegram((s) => s.saved.length);
  const blocked = useChats((s) => s.chats.filter((ch) => ch.blocked).length);
  const muteAll = useSettings((s) => s.muteAll);
  const [q, setQ] = useState('');
  const upd = useCheckUpdates();

  const sections: { key: string; header?: string; footer?: string; rows: RowProps[] }[] = useMemo(
    () => [
      {
        key: 'main',
        rows: [
          { label: 'Saved Messages', tile: { name: 'bookmark', color: TILE.blue }, chevron: true, badge: savedCount || undefined, onPress: () => router.push({ pathname: '/wg/chat/[id]', params: { id: 'saved' } }) },
          { label: 'Recent Calls', tile: { name: 'phone', color: TILE.green }, chevron: true, onPress: () => router.navigate('/wegram/calls') },
          { label: 'Archived Chats', tile: { name: 'archive', color: TILE.orange }, chevron: true, onPress: () => router.push('/wg/archived') },
        ],
      },
      {
        key: 'prefs',
        rows: [
          { label: 'Notifications and Sounds', tile: { name: 'bell', color: TILE.red }, value: muteAll ? 'Off' : undefined, chevron: true, onPress: () => router.push('/wg/notifications') },
          { label: 'Privacy and Security', tile: { name: 'lock', color: TILE.gray }, chevron: true, onPress: () => router.push('/wg/privacy') },
          { label: 'Data and Storage', tile: { name: 'database', color: TILE.green }, chevron: true, onPress: () => router.push('/wg/data') },
          { label: 'Appearance', tile: { name: 'palette', color: TILE.teal }, chevron: true, onPress: () => router.push('/wg/appearance') },
          { label: 'Language', tile: { name: 'globe', color: TILE.indigo }, value: 'English', chevron: true, onPress: () => router.push('/wg/language') },
        ],
      },
      {
        key: 'more',
        rows: [
          { label: 'Chat Backup', tile: { name: 'cloud', color: TILE.blue }, chevron: true, onPress: () => router.push('/backup') },
          { label: 'Invite Friends', tile: { name: 'addPerson', color: TILE.orange }, chevron: true, onPress: () => void shareInvite() },
          { label: 'Blocked Users', tile: { name: 'block', color: TILE.red }, value: blocked ? String(blocked) : 'None', chevron: true, onPress: () => router.push('/wg/privacy') },
        ],
      },
      {
        key: 'help',
        rows: [
          { label: 'Ask a Question', tile: { name: 'question', color: TILE.orange }, chevron: true, onPress: () => router.push('/help') },
          { label: 'Veilgram FAQ', tile: { name: 'info', color: TILE.cyan }, chevron: true, onPress: () => router.push('/help') },
          { label: 'Terms of Service', tile: { name: 'lock', color: TILE.indigo }, chevron: true, onPress: () => router.push('/terms') },
          { label: 'Check for Updates', tile: { name: 'download', color: TILE.green }, value: upd.status, badge: upd.available ? 1 : undefined, chevron: true, onPress: () => void upd.run(), testID: 'wg-check-updates' },
        ],
      },
    ],
    [savedCount, muteAll, blocked, upd],
  );

  const qq = q.trim().toLowerCase();
  const visible = qq ? sections.map((s) => ({ ...s, footer: undefined, rows: s.rows.filter((r) => r.label.toLowerCase().includes(qq)) })).filter((s) => s.rows.length) : sections;

  return (
    <Screen>
      <NavBar title="Settings" right={{ label: 'Edit', onPress: () => router.push('/wg/edit-profile') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={{ backgroundColor: c.bg }}>
          <SearchField value={q} onChangeText={setQ} />
        </View>
        {!qq && me ? (
          <Rise from={0.98}>
          <Tap accessibilityLabel={`${me.displayName}, edit profile`} onPress={() => router.push('/wg/edit-profile')} highlight={c.cellPressed} style={[styles.profile, { backgroundColor: c.cell, borderColor: c.sep }]} testID="wg-profile">
            <WgAvatar id={me.publicKey} name={me.displayName} size={66} uri={me.avatar} />
            <View style={styles.profileText}>
              <Text numberOfLines={1} style={[styles.profileName, { color: c.text }]}>{me.displayName}</Text>
              <Text numberOfLines={1} style={[styles.profileSub, { color: c.textSecondary }]}>{me.phone || me.email}</Text>
              <Text numberOfLines={1} style={[styles.profileSub, { color: c.textSecondary }]}>@{(me.email.split('@')[0] || 'me').toLowerCase()}</Text>
            </View>
          </Tap>
          </Rise>
        ) : null}
        {!qq ? (
          <Rise i={1}>
            <Section footer="Same account, chats and contacts — just the classic Veilchat look. You can come back any time.">
              <SwitchToWechatCard />
            </Section>
          </Rise>
        ) : null}
        {!qq ? <AccountsSection i={2} /> : null}
        {visible.map((s, si) => (
          <Rise key={s.key} i={qq ? 0 : si + 3} delay={qq ? 0 : undefined} duration={qq ? 1 : 320}>
            <Section header={s.header} footer={s.footer} style={qq ? styles.tight : undefined}>
              {s.rows.map((r, i) => (
                <Row key={r.label} {...r} last={i === s.rows.length - 1} />
              ))}
            </Section>
          </Rise>
        ))}
        {!qq ? (
          <Section>
            <Row
              label="Log Out"
              tone="danger"
              center
              last
              onPress={() => void askLogoutCurrent()}
              testID="wg-logout"
            />
          </Section>
        ) : null}
        <Text style={[styles.footer, { color: c.textSecondary }]}>{`Veilgram for Android v${VERSION}\nMade by Zunawet`}</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 30 },
  profile: { marginTop: 14, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: HAIR, borderBottomWidth: HAIR, gap: 14 },
  profileText: { flex: 1, minWidth: 0 },
  profileName: { fontFamily: F.medium, fontSize: 20, lineHeight: 25 },
  profileSub: { fontFamily: F.regular, fontSize: 15, lineHeight: 19 },
  tight: { marginTop: 14 },
  footer: { fontFamily: F.regular, fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: 24 },
});
