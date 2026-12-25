import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { Text } from '@/components/ui/Text';
import type { Chat } from '@/store/types';
import { metrics } from '@/theme/metrics';
import { formatPhoneDisplay } from '@/utils/format';

/** subtitle under a contact name: phone (Figma) → email → short peer id */
export function contactSubtitle(c: Pick<Chat, 'phone' | 'email' | 'peerId'>): string {
  if (c.phone) return formatPhoneDisplay(c.phone);
  if (c.email) return c.email;
  return `${c.peerId.slice(0, 8)}…${c.peerId.slice(-4)}`;
}

/** Add members / Added members row: avatar 42 · name 16/semiBold · subtitle 12/semiBold · trailing control. */
export function MemberRow({ name, subtitle, avatar, right }: { name: string; subtitle: string; avatar?: Chat['avatar']; right?: ReactNode }) {
  return (
    <View style={styles.row}>
      <Avatar avatar={avatar} name={name} size={metrics.addFriend.rowHeight} />
      <View style={styles.text}>
        <Text variant="16/semiBold" numberOfLines={1}>
          {name}
        </Text>
        <Text variant="12/semiBold" color="textMeta" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: metrics.addFriend.rowHeight, flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1, marginLeft: metrics.sheet.memberTextLeft - metrics.frame.margin - metrics.addFriend.rowHeight, gap: metrics.sheet.memberTextGap, paddingTop: metrics.sheet.memberTextNudge },
});
