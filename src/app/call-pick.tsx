/**
 * Who to call.
 *  - `?id=<group>`: pick up to 3 group members (a call holds 4 people including you), then Voice / Video.
 *  - no id ("New Call" in the Calls tab): friends list with a voice and a video button per friend.
 * Styled for the active interface (Veilchat / Veilgram).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text as RNText, View } from 'react-native';

import { placeCall } from '@/calls/start';
import { PageHeader } from '@/components/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { myPeerId } from '@/p2p/engine';
import { MAX_CALL_PEOPLE } from '@/p2p/protocol';
import { useChats } from '@/store/chats';
import { useSettings } from '@/store/settings';
import type { AvatarKey } from '@/theme/assets';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { goBack } from '@/utils/nav';
import { WgIcon } from '@/wegram/Icon';
import { F, useWg } from '@/wegram/theme';
import { NavBar, Screen, Tap, WgAvatar } from '@/wegram/ui';

type Person = { id: string; name: string; avatar?: AvatarKey };
const MAX_PICK = MAX_CALL_PEOPLE - 1;

export default function CallPick() {
  const { id, video } = useLocalSearchParams<{ id?: string; video?: string }>();
  const mode = useSettings((s) => s.appMode);
  const chats = useChats((s) => s.chats);
  const group = id ? chats.find((c) => c.id === id && c.kind === 'group') : undefined;
  const me = myPeerId();
  const people: Person[] = useMemo(() => {
    if (group) {
      return (group.members ?? [])
        .filter((m) => m !== me)
        .map((m) => {
          const friend = chats.find((c) => c.id === m && c.kind !== 'group');
          return { id: m, name: friend?.name || group.memberNames?.[m] || 'Member', avatar: friend?.avatar };
        });
    }
    return chats
      .filter((c) => c.kind !== 'group' && !c.blocked && !c.demo)
      .map((c) => ({ id: c.id, name: c.name, avatar: c.avatar }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [chats, group, me]);
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (pid: string) => setPicked((p) => (p.includes(pid) ? p.filter((x) => x !== pid) : p.length >= MAX_PICK ? p : [...p, pid]));
  const close = () => (router.canGoBack() ? router.back() : goBack());
  const call = (v: boolean, pid?: string) => {
    close();
    if (group) void placeCall(group.id, v, picked);
    else if (pid) void placeCall(pid, v);
  };
  const title = group ? 'Group call' : 'New call';
  const hint = group ? `Choose up to ${MAX_PICK} people (${picked.length}/${MAX_PICK})` : people.length ? 'Tap the phone or camera to call' : 'Add friends to call them.';
  const preferVideo = video === '1';
  return mode === 'wegram' ? (
    <WgPick title={title} hint={hint} people={people} group={!!group} picked={picked} toggle={toggle} call={call} close={close} preferVideo={preferVideo} />
  ) : (
    <VcPick title={title} hint={hint} people={people} group={!!group} picked={picked} toggle={toggle} call={call} preferVideo={preferVideo} />
  );
}

type PickProps = { title: string; hint: string; people: Person[]; group: boolean; picked: string[]; toggle: (id: string) => void; call: (video: boolean, id?: string) => void; preferVideo: boolean };

function WgPick({ title, hint, people, group, picked, toggle, call, close, preferVideo }: PickProps & { close: () => void }) {
  const c = useWg();
  return (
    <Screen list>
      <NavBar title={title} left={{ label: 'Cancel', onPress: close }} right={group ? { label: preferVideo ? 'Video' : 'Call', bold: true, disabled: picked.length === 0, onPress: () => call(preferVideo) } : undefined} />
      <RNText style={[styles.wgHint, { color: c.textSecondary, fontFamily: F.regular }]}>{hint}</RNText>
      <FlatList
        data={people}
        keyExtractor={(p) => p.id}
        renderItem={({ item, index }) => {
          const on = picked.includes(item.id);
          const row = (
            <View style={styles.wgRow}>
              <WgAvatar id={item.id} name={item.name} size={40} avatar={item.avatar} />
              <RNText style={[styles.wgName, { color: c.text, fontFamily: F.medium }]} numberOfLines={1}>
                {item.name}
              </RNText>
              {group ? (
                <View style={[styles.check, { borderColor: on ? c.accent : c.textSecondary, backgroundColor: on ? c.accent : 'transparent' }]}>{on ? <WgIcon name="check" size={14} color="#FFFFFF" width={2.6} /> : null}</View>
              ) : (
                <>
                  <Tap accessibilityLabel={`Voice call ${item.name}`} onPress={() => call(false, item.id)} style={styles.iconBtn} hitSlop={6}>
                    <WgIcon name="phone" size={24} color={c.accent} />
                  </Tap>
                  <Tap accessibilityLabel={`Video call ${item.name}`} onPress={() => call(true, item.id)} style={styles.iconBtn} hitSlop={6}>
                    <WgIcon name="video" size={26} color={c.accent} />
                  </Tap>
                </>
              )}
              {index < people.length - 1 ? <View style={[styles.wgSep, { backgroundColor: c.sep }]} /> : null}
            </View>
          );
          return group ? (
            <Tap accessibilityLabel={`${item.name}${on ? ', selected' : ''}`} accessibilityRole="switch" accessibilityState={{ checked: on }} onPress={() => toggle(item.id)} highlight={c.cellPressed}>
              {row}
            </Tap>
          ) : (
            row
          );
        }}
      />
      {group ? (
        <View style={styles.wgBar}>
          <Tap accessibilityLabel="Start voice call" disabled={picked.length === 0} onPress={() => call(false)} style={[styles.wgBtn, { backgroundColor: c.accent, opacity: picked.length ? 1 : 0.4 }]}>
            <WgIcon name="phoneFill" size={20} color="#FFFFFF" />
            <RNText style={[styles.wgBtnText, { fontFamily: F.semi }]}>Voice</RNText>
          </Tap>
          <Tap accessibilityLabel="Start video call" disabled={picked.length === 0} onPress={() => call(true)} style={[styles.wgBtn, { backgroundColor: c.accent, opacity: picked.length ? 1 : 0.4 }]}>
            <WgIcon name="video" size={20} color="#FFFFFF" />
            <RNText style={[styles.wgBtnText, { fontFamily: F.semi }]}>Video</RNText>
          </Tap>
        </View>
      ) : null}
    </Screen>
  );
}

function VcPick({ title, hint, people, group, picked, toggle, call }: PickProps) {
  const { colors } = useTheme();
  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <PageHeader title={title} />
      <Text variant="14/regular" color="textMeta" style={styles.vcHint}>
        {hint}
      </Text>
      <FlatList
        data={people}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ paddingBottom: group ? 110 : 30 }}
        renderItem={({ item }) => {
          const on = picked.includes(item.id);
          const body = (
            <>
              <Avatar avatar={item.avatar} name={item.name} size={46} />
              <Text variant="16/semiBold" color="textPrimary" numberOfLines={1} style={layoutStyles.fill}>
                {item.name}
              </Text>
              {group ? (
                <View style={[styles.check, { borderColor: on ? colors.textBrand : colors.textMeta, backgroundColor: on ? colors.textBrand : 'transparent' }]}>{on ? <WgIcon name="check" size={14} color="#FFFFFF" width={2.6} /> : null}</View>
              ) : (
                <>
                  <Pressable accessibilityLabel={`Voice call ${item.name}`} onPress={() => call(false, item.id)} style={styles.iconBtn}>
                    <WgIcon name="phone" size={24} color={colors.textBrand} />
                  </Pressable>
                  <Pressable accessibilityLabel={`Video call ${item.name}`} onPress={() => call(true, item.id)} style={styles.iconBtn}>
                    <WgIcon name="video" size={26} color={colors.textBrand} />
                  </Pressable>
                </>
              )}
            </>
          );
          return group ? (
            <Pressable accessibilityLabel={`${item.name}${on ? ', selected' : ''}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} feedback="row" onPress={() => toggle(item.id)} style={styles.vcRow}>
              {body}
            </Pressable>
          ) : (
            <View style={styles.vcRow}>{body}</View>
          );
        }}
      />
      {group ? (
        <View style={styles.vcBar}>
          <Pressable accessibilityLabel="Start voice call" disabled={picked.length === 0} onPress={() => call(false)} style={[styles.vcBtn, { backgroundColor: colors.textBrand }]}>
            <WgIcon name="phoneFill" size={20} color="#FFFFFF" />
            <Text variant="16/semiBold" color="onPrimary">
              Voice
            </Text>
          </Pressable>
          <Pressable accessibilityLabel="Start video call" disabled={picked.length === 0} onPress={() => call(true)} style={[styles.vcBtn, { backgroundColor: colors.textBrand }]}>
            <WgIcon name="video" size={20} color="#FFFFFF" />
            <Text variant="16/semiBold" color="onPrimary">
              Video
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wgHint: { fontSize: 13, paddingHorizontal: 16, paddingVertical: 8 },
  wgRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 8, height: 56, gap: 12 },
  wgName: { flex: 1, fontSize: 16.5 },
  wgSep: { position: 'absolute', left: 66, right: 0, bottom: 0, height: StyleSheet.hairlineWidth },
  wgBar: { flexDirection: 'row', gap: 10, padding: 12, paddingBottom: 24 },
  wgBtn: { flex: 1, height: 48, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  wgBtnText: { color: '#FFFFFF', fontSize: 16 },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.6, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { padding: 8 },
  vcHint: { marginHorizontal: metrics.frame.margin, marginTop: metrics.page.contentGap, marginBottom: 6 },
  vcRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: metrics.frame.margin, paddingVertical: 10, gap: 12 },
  vcBar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, padding: metrics.frame.margin, paddingBottom: 28 },
  vcBtn: { flex: 1, height: 50, borderRadius: 25, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
