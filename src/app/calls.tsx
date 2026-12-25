import { FlatList, StyleSheet, View } from 'react-native';

import { durationText, useCallHistory, type CallEntry } from '@/calls/history';
import { placeCall } from '@/calls/start';
import { useBgCalls } from '@/calls/useBgCalls';
import { PageHeader } from '@/components/PageHeader';
import { SettingRow } from '@/components/settings/SettingRow';
import { Avatar } from '@/components/ui/Avatar';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { listStamp } from '@/wegram/format';
import { WgIcon } from '@/wegram/Icon';

/** Veilchat → More → Calls: "Always ring" setting + call history (tap to call back). */
export default function CallsScreen() {
  const { colors } = useTheme();
  const entries = useCallHistory();
  const bg = useBgCalls();
  const head = (
    <View style={styles.head}>
      {bg.supported ? (
        <>
          <SettingRow i={0} icon="Outline_PhoneCalling" label="Always ring" hint="Keep a background connection so calls ring when the app is closed" toggle={{ value: bg.on, onChange: bg.toggle }} />
          <Text variant="14/regular" color="textMeta" style={styles.note}>
            {bg.on ? 'Calls ring even when Veilchat is closed. A small permanent notification shows while this is on.' : 'Calls only ring while Veilchat is open.'}
          </Text>
          {bg.on && !bg.batteryOk ? <SettingRow i={1} icon="Outline_ClockCircle" label="Allow background activity" hint="Opens the battery setting so Android doesn’t stop the call service" onPress={bg.fixBattery} /> : null}
        </>
      ) : null}
      <Text variant="16/semiBold" color="textTitle" style={styles.section}>
        Recent calls
      </Text>
      {entries.length === 0 ? (
        <Text variant="14/regular" color="textMeta" style={styles.note}>
          No calls yet. Start one with the phone or camera button in a chat.
        </Text>
      ) : null}
    </View>
  );
  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <PageHeader title="Calls" />
      <FlatList data={entries} keyExtractor={(e) => e.msg.id} ListHeaderComponent={head} renderItem={({ item }) => <Row e={item} />} contentContainerStyle={styles.list} />
    </View>
  );
}

function Row({ e }: { e: CallEntry }) {
  const { colors } = useTheme();
  const call = e.msg.call!;
  const missed = call.dir === 'in' && call.result === 'missed';
  const name = e.chat?.name ?? e.msg.senderName ?? 'Unknown';
  const dur = durationText(call.dur);
  const canCall = !!e.chat && !e.chat.left && !e.chat.blocked;
  return (
    <Pressable accessibilityLabel={`${name}, ${e.msg.text}${dur ? `, ${dur}` : ''}. ${canCall ? 'Call back' : ''}`} feedback="row" onPress={() => (canCall ? void placeCall(e.msg.chatId, call.video) : undefined)} style={styles.row}>
      <Avatar avatar={e.chat?.avatar} name={name} size={46} />
      <View style={styles.rowText}>
        <Text variant="16/semiBold" color="textPrimary" numberOfLines={1} style={missed ? { color: colors.danger } : null}>
          {name}
        </Text>
        <View style={styles.sub}>
          <WgIcon name={call.dir === 'in' ? 'arrowIn' : 'arrowOut'} size={14} color={missed ? colors.danger : colors.textMeta} />
          <Text variant="14/regular" color="textMeta" numberOfLines={1} style={styles.subText}>
            {e.msg.text}
            {dur ? ` · ${dur}` : ''}
          </Text>
        </View>
      </View>
      <Text variant="12/regular" color="textMeta">
        {listStamp(e.msg.ts)}
      </Text>
      <View style={styles.callIcon}>
        <WgIcon name={call.video ? 'video' : 'phone'} size={22} color={colors.textBrand} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 40 },
  head: { marginTop: metrics.page.contentGap, gap: metrics.settings.gap },
  note: { marginHorizontal: metrics.frame.margin, marginTop: -4 },
  section: { marginHorizontal: metrics.frame.margin, marginTop: 14 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: metrics.frame.margin, paddingVertical: 10, gap: 12 },
  rowText: { flex: 1, minWidth: 0 },
  sub: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  subText: { flexShrink: 1 },
  callIcon: { marginLeft: 4 },
});
