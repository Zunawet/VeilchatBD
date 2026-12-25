/** Figma "Telegram Edit Profile": photo, first/last name, number, username, log out. */
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { getAccount } from '@/auth/account';
import { logout } from '@/auth/session';
import { updateMyProfile } from '@/p2p/engine';
import { useIdentity } from '@/store/identity';
import { pickAvatar, setAvatar } from '@/utils/avatar';
import { confirmAction, notice } from '@/utils/notice';
import { WgIcon } from '@/wegram/Icon';
import { F, useWg } from '@/wegram/theme';
import { HAIR, NavBar, Row, Screen, Section, T, Tap, WgAvatar } from '@/wegram/ui';
import { Swap } from '@/motion/kit';

export default function WegramEditProfile() {
  const c = useWg();
  const me = useIdentity((s) => s.identity);
  const update = useIdentity((s) => s.update);
  const [first, setFirst] = useState(() => (me?.displayName ?? '').split(' ')[0] ?? '');
  const [last, setLast] = useState(() => (me?.displayName ?? '').split(' ').slice(1).join(' '));
  const [saving, setSaving] = useState(false);
  if (!me) return <Screen>{null}</Screen>;
  const name = `${first.trim()} ${last.trim()}`.trim();
  const changed = name && name !== me.displayName;

  const done = async () => {
    if (!changed) return router.back();
    setSaving(true);
    update({ displayName: name.slice(0, 64) });
    await Promise.all([updateMyProfile({ name: name.slice(0, 64), phone: me.phone, email: me.email || undefined }), getAccount()?.setDisplayName(name).catch(() => undefined)]).catch(() => undefined);
    setSaving(false);
    router.back();
  };
  const photo = async () => {
    const r = await pickAvatar();
    if (r === 'error') notice('Couldn’t use that photo', 'Please pick a different image.');
    else if (r) setAvatar(r);
  };
  const field = { color: c.text, fontFamily: F.regular, fontSize: 17 } as const;

  return (
    <Screen>
      <NavBar title="Edit Profile" left={{ icon: 'back', label: 'Back', onPress: () => router.back() }} right={{ label: 'Done', bold: true, disabled: saving || !name, onPress: () => void done() }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={[styles.top, { backgroundColor: c.cell, borderColor: c.sep }]}>
          <Tap accessibilityLabel="Set profile photo" onPress={() => void photo()} style={styles.photo}>
            <Swap k={me.avatar ?? 'none'} dy={0}>
              <WgAvatar id={me.publicKey} name={me.displayName} size={66} uri={me.avatar} />
            </Swap>
            <View style={styles.cam}>
              <WgIcon name="camera" size={26} color="#FFFFFF" width={1.8} />
            </View>
          </Tap>
          <View style={styles.names}>
            <TextInput value={first} onChangeText={setFirst} placeholder="First Name" placeholderTextColor={c.textSecondary} accessibilityLabel="First name" style={[styles.input, field]} maxLength={40} />
            <View style={[styles.sep, { backgroundColor: c.sep }]} />
            <TextInput value={last} onChangeText={setLast} placeholder="Last Name" placeholderTextColor={c.textSecondary} accessibilityLabel="Last name" style={[styles.input, field]} maxLength={40} />
          </View>
        </View>
        <T size={13} color={c.textTertiary} style={styles.footer}>Enter your name and add an optional profile photo. Your contacts see the new name right away.</T>
        <Section i={0}>
          <Row label="Email" value={me.email} />
          <Row label="Phone Number" value={me.phone || 'Not set'} />
          <Row label="Username" value={`@${(me.email.split('@')[0] || 'me').toLowerCase()}`} last />
        </Section>
        <Section i={1}>
          <Row label="Log Out" tone="danger" center last onPress={() => void confirmAction('Log out?', 'Your chats stay encrypted on this device and come back when you sign in again.', 'Log Out').then((ok) => ok && void logout())} />
        </Section>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  top: { marginTop: 20, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, borderTopWidth: HAIR, borderBottomWidth: HAIR },
  photo: { width: 66, height: 66, marginVertical: 12 },
  cam: { ...StyleSheet.absoluteFill, borderRadius: 33, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  names: { flex: 1, marginLeft: 16 },
  input: { height: 44, paddingVertical: 0 },
  sep: { height: HAIR },
  footer: { paddingHorizontal: 16, paddingTop: 7 },
});
