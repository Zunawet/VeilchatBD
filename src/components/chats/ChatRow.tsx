import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { useReduceMotion } from '@/motion/config';

import { TypingDots } from '@/components/motion/TypingDots';
import { Bump, Rise, Swap } from '@/motion/kit';

import { GroupAvatar } from '@/components/groups/GroupAvatar';
import { Avatar } from '@/components/ui/Avatar';
import { OnlineDot } from '@/components/ui/OnlineDot';
import { useOnline } from '@/utils/presence';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import type { ChatPreview } from '@/store/chats';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { useSettings } from '@/store/settings';
import { formatListStamp } from '@/utils/format';
import { gradients } from '@/theme/tokens';

const R = metrics.chats.row;

/** "Card Message" — avatar 42, name 16/semiBold, preview 12/medium, stamp 12/medium, unread badge. */
function ChatRowImpl({
  chat,
  onPress,
  me,
  actions,
  onAction,
}: {
  chat: ChatPreview;
  onPress: (id: string) => void;
  me?: string;
  /** swipe actions, exposed to screen readers as accessibility actions */
  actions?: { name: string; label: string }[];
  onAction?: (name: string) => void;
}) {
  const { colors, scheme } = useTheme();
  const online = useOnline(chat);
  const stamp = chat.last ? formatListStamp(chat.last.ts, chat.last.dateShown) : undefined;
  const hideHistory = useSettings((s) => s.hideHistory);
  // "Hide Chat History" (More): previews are hidden from the list, the chat itself is untouched
  const preview = chat.typing ? 'typing…' : hideHistory || chat.hideHistory || chat.protected ? '' : (chat.last?.text ?? '');
  const a11y = `${chat.name}${online ? ', online' : ''}. ${chat.unread ? `${chat.unread} unread. ` : ''}${preview}${stamp ? `. ${stamp.time}` : ''}`;
  return (
    <Pressable
      feedback="row"
      accessibilityLabel={a11y}
      accessibilityActions={actions}
      onAccessibilityAction={onAction ? (e) => onAction(e.nativeEvent.actionName) : undefined}
      onPress={() => onPress(chat.id)}
      style={styles.row}>
      <View>
        {chat.unread > 0 && chat.kind !== 'group' ? <UnreadRing /> : null}
        {chat.kind === 'group' ? <GroupAvatar group={chat} me={me} /> : <Avatar avatar={chat.avatar} name={chat.name} size={R.avatar} />}
        {chat.kind !== 'group' ? <OnlineDot on={online} avatar={R.avatar} ring={colors.bg} dark={scheme === 'dark'} /> : null}
      </View>
      <View style={[styles.text, chat.kind === 'group' ? styles.groupText : null]}>
        <Text variant="16/semiBold" numberOfLines={1}>
          {chat.name}
        </Text>
        {chat.typing ? (
          <Swap k="typing" style={[styles.preview, styles.typing]}>
            <Text variant="12/medium" color="link">
              typing
            </Text>
            <TypingDots />
          </Swap>
        ) : (
          <Swap k={`p:${preview}`} style={styles.preview}>
            <Text variant="12/medium" color="textMuted" numberOfLines={1}>
              {preview}
            </Text>
          </Swap>
        )}
      </View>
      {stamp ? (
        <View style={styles.stamp}>
          <Text variant="12/medium" color="textMeta">
            {stamp.time}
          </Text>
          {stamp.date ? (
            <Text variant="12/medium" color="textMeta" style={styles.date}>
              {stamp.date}
            </Text>
          ) : null}
        </View>
      ) : null}
      {chat.unread > 0 ? (
        <Rise from={0.4} dy={0} duration={240} style={styles.badgePos}>
        <Bump value={chat.unread} to={1.2}>
        <View style={[styles.badge, { backgroundColor: colors.badgeBg }]}>
          <LinearGradient colors={gradients.lightBlue.colors} start={gradients.lightBlue.start} end={gradients.lightBlue.end} style={[StyleSheet.absoluteFill, styles.badgeGrad]} />
          <Text variant="12/medium" color="badgeText">
            {chat.unread > 99 ? '99+' : chat.unread}
          </Text>
        </View>
        </Bump>
        </Rise>
      ) : null}
    </Pressable>
  );
}

export const ChatRow = memo(ChatRowImpl);

const RING = 3;
/** slowly turning gradient ring around the avatar of a chat with unread messages */
function UnreadRing() {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const a = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    a.set(withRepeat(withTiming(360, { duration: 4000, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(a);
  }, [a, reduce]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${a.value}deg` }] }));
  return (
    <Rise from={0.85} dy={0} duration={320} pointerEvents="none" style={styles.ring}>
      <Animated.View style={[StyleSheet.absoluteFill, spin]}>
        <LinearGradient colors={[gradients.lightBlue.colors[0], gradients.blue.colors[0], gradients.lightBlue.colors[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.ringRound]} />
      </Animated.View>
      <View style={[styles.ringGap, { backgroundColor: colors.bg }]} />
    </Rise>
  );
}

const styles = StyleSheet.create({
  row: { height: R.height, flexDirection: 'row', marginHorizontal: metrics.frame.margin },
  text: { position: 'absolute', left: R.textLeft, right: R.previewRight, top: 0 },
  groupText: { left: metrics.groups.textLeft },
  preview: { position: 'absolute', top: R.previewTop, left: 0, right: 0 },
  stamp: { position: 'absolute', right: 0, top: R.stampTop, flexDirection: 'row' },
  date: { marginLeft: R.stampDateGap },
  typing: { flexDirection: 'row', alignItems: 'center', gap: metrics.typingDots.textGap },
  ring: { position: 'absolute', left: -RING, top: -RING, width: R.avatar + RING * 2, height: R.avatar + RING * 2, borderRadius: R.avatar, overflow: 'hidden' },
  ringRound: { borderRadius: R.avatar },
  ringGap: { position: 'absolute', left: 2, top: 2, right: 2, bottom: 2, borderRadius: R.avatar },
  badgeGrad: { borderRadius: R.badgeRadius },
  badgePos: { position: 'absolute', right: 0, bottom: 0 },
  badge: {
    minWidth: R.badgeMinWidth,
    height: R.badgeHeight,
    borderRadius: R.badgeRadius,
    paddingHorizontal: R.badgePadX,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
