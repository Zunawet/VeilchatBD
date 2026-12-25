import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { GroupAvatar } from '@/components/groups/GroupAvatar';
import { Avatar } from '@/components/ui/Avatar';
import { ONLINE_GREEN, OnlineDot } from '@/components/ui/OnlineDot';
import { useTheme } from '@/theme/ThemeProvider';
import { usePresence } from '@/utils/presence';
import { Pressable } from '@/components/ui/Pressable';
import { IconButtonMd } from '@/components/ui/Buttons';
import { Text } from '@/components/ui/Text';
import { TypingDots } from '@/components/motion/TypingDots';
import { Rise, Swap } from '@/motion/kit';
import { goBack } from '@/utils/nav';
import type { Chat } from '@/store/types';
import { metrics } from '@/theme/metrics';
import { placeCall } from '@/calls/start';

const C = metrics.conversation;

/**
 * Conversation header — one compact row: back · avatar · name + live status · video · call.
 * Tapping the name/avatar opens contact / group info. Status changes (typing ⇄ subtitle) cross-fade.
 */
export function ConversationHeader({ chat, me }: { chat: Chat; me?: string }) {
  const group = chat.kind === 'group';
  const info = () => router.push({ pathname: '/info/[id]', params: { id: chat.id } });
  const { colors, scheme } = useTheme();
  const presence = usePresence(chat);
  // 1:1: live status ("online" / "last seen 5 minutes ago"); groups: membership
  const subtitle = group ? (chat.left ? 'You’re no longer a member' : `${chat.members?.length ?? 0} members`) : presence.text;
  return (
    <View style={styles.row}>
      <IconButtonMd icon="Outline_ArrowLeft" label="Back" onPress={() => goBack()} />
      <Pressable accessibilityLabel={`${chat.name}. ${subtitle}. Open ${group ? 'group' : 'contact'} information`} feedback="row" onPress={info} style={styles.who}>
        <Rise from={0.85} dy={0} duration={280}>
          {group ? <GroupAvatar group={chat} me={me} /> : <Avatar avatar={chat.avatar} name={chat.name} size={metrics.buttonMd.size} />}
          {!group ? <OnlineDot on={presence.online} avatar={metrics.buttonMd.size} ring={colors.bg} dark={scheme === 'dark'} /> : null}
        </Rise>
        <Rise dx={10} dy={0} delay={60} duration={300} style={[styles.info, group ? styles.groupInfo : null]}>
          <Text variant="16/semiBold" color="textTitle" numberOfLines={1} accessibilityRole="header">
            {chat.name}
          </Text>
          <Swap k={chat.typing ? 'typing' : presence.online ? 'online' : 'sub'} style={styles.status}>
            {chat.typing ? (
              <View style={styles.typing} accessibilityLiveRegion="polite" accessibilityLabel={`${chat.name} is typing`}>
                <Text variant="12/regular" color="link">
                  typing
                </Text>
                <TypingDots />
              </View>
            ) : (
              <Text variant="12/regular" color="textMeta" numberOfLines={1} style={presence.online && !group ? { color: scheme === 'dark' ? ONLINE_GREEN.dark : ONLINE_GREEN.light } : null}>
                {subtitle}
              </Text>
            )}
          </Swap>
        </Rise>
      </Pressable>
      <Rise delay={90} from={0.7} dy={0} duration={260}>
        <IconButtonMd icon="Outline_Videocamera" label={`Video call ${chat.name}`} shadow={false} bare onPress={() => void placeCall(chat.id, true)} />
      </Rise>
      <Rise delay={140} from={0.7} dy={0} duration={260}>
        <IconButtonMd icon="Outline_Phone" label={`Call ${chat.name}`} shadow={false} bare onPress={() => void placeCall(chat.id, false)} />
      </Rise>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginTop: C.headerTop, marginHorizontal: metrics.frame.margin - 4, flexDirection: 'row', alignItems: 'center', gap: 2 },
  who: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', marginLeft: 6, paddingVertical: 2, borderRadius: 12 },
  info: { flex: 1, minWidth: 0, marginLeft: 10 },
  groupInfo: { marginLeft: C.groupTextGap },
  status: { marginTop: 2, minHeight: 16 },
  typing: { flexDirection: 'row', alignItems: 'center', gap: metrics.typingDots.textGap },
});
