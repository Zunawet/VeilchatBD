import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { durationText, useCallHistory, type CallEntry } from '@/calls/history';
import { placeCall } from '@/calls/start';
import { useChats } from '@/store/chats';
import { listStamp } from '@/wegram/format';
import { WgIcon } from '@/wegram/Icon';
import { useSlider } from '@/wegram/motion';
import { F, useWg } from '@/wegram/theme';
import { EmptyState, NavBar, Screen, Tap, WgAvatar } from '@/wegram/ui';

/** Figma "Telegram Calls": All / Missed segmented control + call history. Tap a row to call back. */
export default function WegramCalls() {
  const c = useWg();
  const [tab, setTab] = useState<'all' | 'missed'>('all');
  const slider = useSlider(tab === 'all' ? 0 : 1);
  const entries = useCallHistory(tab);
  const seg = (
    <View style={[styles.seg, { backgroundColor: c.scheme === 'dark' ? '#2C2C2E' : '#E3E3E8' }]} accessibilityRole="tablist">
      <Animated.View pointerEvents="none" style={[styles.thumb, styles.segOn, { backgroundColor: c.scheme === 'dark' ? '#636366' : '#FFFFFF' }, slider.style]} />
      {(['all', 'missed'] as const).map((k, i) => {
        const on = tab === k;
        return (
          <View key={k} onLayout={slider.onLayout(i)} style={styles.segCell}>
          <Tap accessibilityRole="tab" accessibilityLabel={k === 'all' ? 'All' : 'Missed'} accessibilityState={{ selected: on }} onPress={() => setTab(k)} style={styles.segItem}>
            <Text style={[styles.segText, { color: c.text, fontFamily: on ? F.semi : F.regular }]}>{k === 'all' ? 'All' : 'Missed'}</Text>
          </Tap>
          </View>
        );
      })}
    </View>
  );
  return (
    <Screen list>
      <NavBar center={seg} right={{ icon: 'phonePlus', a11y: 'New Call', onPress: () => router.push('/call-pick') }} />
      {entries.length === 0 ? (
        <EmptyState
          key={tab}
          icon={tab === 'all' ? 'tabCalls' : 'callOut'}
          title={tab === 'all' ? 'No recent calls' : 'No missed calls'}
          text={tab === 'all' ? 'Your voice and video calls will show up here. Start one with the button at the top.' : 'Calls you didn’t answer will appear here.'}
        />
      ) : (
        <Animated.View key={tab} entering={FadeIn.duration(180)} style={styles.fill}>
          <FlatList data={entries} keyExtractor={(e) => e.msg.id} renderItem={({ item, index }) => <CallRow e={item} last={index === entries.length - 1} />} />
        </Animated.View>
      )}
    </Screen>
  );
}

function CallRow({ e, last }: { e: CallEntry; last: boolean }) {
  const c = useWg();
  const deleteMessage = useChats((s) => s.deleteMessage);
  const call = e.msg.call!;
  const missed = call.dir === 'in' && call.result === 'missed';
  const name = e.chat?.name ?? e.msg.senderName ?? 'Unknown';
  const kind = call.video ? 'Video' : 'Voice';
  const what = missed ? `Missed ${kind.toLowerCase()} call` : `${call.dir === 'in' ? 'Incoming' : 'Outgoing'} ${kind.toLowerCase()}${call.group ? ' · group' : ''}`;
  const dur = durationText(call.dur);
  const canCall = !!e.chat && !e.chat.left && !e.chat.blocked;
  return (
    <Tap
      accessibilityLabel={`${name}, ${what}${dur ? `, ${dur}` : ''}, ${listStamp(e.msg.ts)}. ${canCall ? 'Call back' : ''}`}
      onPress={() => (canCall ? void placeCall(e.msg.chatId, call.video) : undefined)}
      onLongPress={() => deleteMessage(e.msg.chatId, e.msg.id)}
      highlight={c.cellPressed}
    >
      <View style={styles.row}>
        <WgAvatar id={e.msg.chatId} name={name} size={42} avatar={e.chat?.avatar} group={e.chat?.kind === 'group'} />
        <View style={styles.text}>
          <Text style={[styles.name, { color: missed ? c.red : c.text, fontFamily: F.semi }]} numberOfLines={1}>
            {name}
          </Text>
          <View style={styles.subRow}>
            <WgIcon name={call.dir === 'in' ? 'arrowIn' : 'arrowOut'} size={14} color={missed ? c.red : c.textSecondary} />
            <Text style={[styles.sub, { color: c.textSecondary, fontFamily: F.regular }]} numberOfLines={1}>
              {what}
              {dur ? ` (${dur})` : ''}
            </Text>
          </View>
        </View>
        <Text style={[styles.stamp, { color: c.textSecondary, fontFamily: F.regular }]}>{listStamp(e.msg.ts)}</Text>
        <Tap accessibilityLabel={`${name} info`} onPress={() => router.push({ pathname: '/wg/info/[id]', params: { id: e.msg.chatId } })} style={styles.info} hitSlop={8}>
          <WgIcon name="info" size={22} color={c.accent} />
        </Tap>
        {!last ? <View style={[styles.sep, { backgroundColor: c.sep }]} /> : null}
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  seg: { flexDirection: 'row', borderRadius: 9, padding: 2, width: 180 },
  segCell: { flex: 1 },
  segItem: { height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  thumb: { position: 'absolute', top: 2, left: 0, height: 28, borderRadius: 7 },
  segOn: { boxShadow: '0px 2px 6px rgba(0,0,0,0.12)' },
  segText: { fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 10, height: 62 },
  text: { flex: 1, minWidth: 0, marginLeft: 12 },
  name: { fontSize: 16.5 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  sub: { fontSize: 14, flexShrink: 1 },
  stamp: { fontSize: 14, marginHorizontal: 8 },
  info: { padding: 4 },
  sep: { position: 'absolute', left: 68, right: 0, bottom: 0, height: StyleSheet.hairlineWidth },
});
