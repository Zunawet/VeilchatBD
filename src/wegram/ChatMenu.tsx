/**
 * Long-press on a chat (Figma "Telegram Chat Modal"): dimmed backdrop, a peek of the conversation
 * (header + last messages) and a menu — Mark as Unread/Read · Pin · Mute · Archive · Delete.
 */
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { useChats } from '@/store/chats';
import type { Message } from '@/store/types';
import { formatTime } from '@/utils/format';
import type { RowAction, RowModel } from '@/wegram/ChatRow';
import { usePresence } from '@/utils/presence';
import { fadeStagger, POP_IN } from '@/wegram/motion';
import { WgIcon, type WgIconName } from '@/wegram/Icon';
import { useWegram } from '@/wegram/store';
import { F, useWg } from '@/wegram/theme';
import { HAIR, Tap, WgAvatar } from '@/wegram/ui';

const EMPTY: Message[] = [];

export function ChatMenu({ m, onAction, onOpen, onDismiss }: { m: RowModel; onAction: (id: string, a: RowAction) => void; onOpen: () => void; onDismiss: () => void }) {
  const c = useWg();
  const { chat } = m;
  const presence = usePresence(chat);
  const msgs = useChats((s) => s.messages[chat.id] ?? EMPTY);
  const saved = useWegram((s) => s.saved);
  const peek = m.saved
    ? saved.slice(-4).map((s) => ({ id: s.id, text: s.text, ts: s.ts, mine: true }))
    : chat.protected
      ? []
      : msgs.slice(-4).map((x) => ({ id: x.id, text: x.text ?? '', ts: x.ts, mine: x.from === 'me' }));
  const items: { key: RowAction; label: string; icon: WgIconName; danger?: boolean }[] = [
    ...(m.saved ? [] : [chat.unread > 0 || m.marked ? { key: 'read' as const, label: 'Mark as Read', icon: 'read' as const } : { key: 'unread' as const, label: 'Mark as Unread', icon: 'unread' as const }]),
    ...(m.archived ? [] : [m.pinned ? { key: 'unpin' as const, label: 'Unpin', icon: 'unpin' as const } : { key: 'pin' as const, label: 'Pin', icon: 'pin' as const }]),
    ...(m.saved ? [] : [{ key: 'mute' as const, label: chat.muted ? 'Unmute' : 'Mute', icon: (chat.muted ? 'unmute' : 'muted') as WgIconName }]),
    ...(m.saved ? [] : [m.archived ? { key: 'unarchive' as const, label: 'Unarchive', icon: 'unarchive' as const } : { key: 'archive' as const, label: 'Archive', icon: 'archive' as const }]),
    ...(m.saved || chat.kind !== 'group' || chat.left ? [{ key: 'delete' as const, label: m.saved ? 'Clear History' : 'Delete', icon: 'trash' as const, danger: true }] : []),
  ];
  const title = m.saved ? 'Saved Messages' : chat.name;
  return (
    <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(140)} style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: c.scheme === 'dark' ? 'rgba(0,0,0,0.78)' : 'rgba(30,30,40,0.45)' }]}>
      <Tap accessibilityLabel="Close menu" onPress={onDismiss} style={StyleSheet.absoluteFill}>
        <View />
      </Tap>
      <Animated.View entering={POP_IN} style={styles.stack}>
        <Tap accessibilityLabel={`Open ${title}`} onPress={onOpen} style={[styles.peek, { backgroundColor: c.scheme === 'dark' ? '#1C1C1D' : '#FFFFFF' }]}>
          <View style={[styles.peekHead, { borderBottomColor: c.sep }]}>
            <View style={styles.peekTitle}>
              <Text numberOfLines={1} style={[styles.name, { color: c.text }]}>{title}</Text>
              {!m.saved ? <Text numberOfLines={1} style={[styles.status, { color: presence.online ? c.accent : c.textSecondary }]}>{presence.text}</Text> : null}
            </View>
            <WgAvatar id={chat.id} name={chat.name} size={36} avatar={chat.avatar} saved={m.saved} group={chat.kind === 'group'} />
          </View>
          <View style={[styles.peekBody, { backgroundColor: c.scheme === 'dark' ? '#202020' : '#DCE8D2' }]}>
            {peek.length ? (
              peek.map((p) => (
                <View key={p.id} style={[styles.bubble, p.mine ? styles.mine : styles.theirs, { backgroundColor: p.mine ? c.outBubble : c.inBubble }]}>
                  <Text numberOfLines={3} style={[styles.bubbleText, { color: p.mine ? c.outText : c.inText }]}>{p.text}</Text>
                  <Text style={[styles.bubbleTime, { color: p.mine ? c.outMeta : c.inMeta }]}>{formatTime(p.ts)}</Text>
                </View>
              ))
            ) : (
              <Text style={[styles.none, { color: c.textSecondary }]}>{chat.protected ? 'This chat is locked' : 'No messages here yet'}</Text>
            )}
          </View>
        </Tap>
        <View style={[styles.menu, { backgroundColor: c.menuBg }]} accessibilityRole="menu">
          {items.map((it, i) => (
            <Animated.View key={it.key} entering={fadeStagger(i, 90)}>
            <Tap
              accessibilityRole="menuitem"
              accessibilityLabel={it.label}
              highlight={c.cellPressed}
              onPress={() => {
                onDismiss();
                onAction(chat.id, it.key);
              }}
              style={[styles.item, i < items.length - 1 ? { borderBottomColor: c.menuSep, borderBottomWidth: HAIR } : null]}>
              <Text style={[styles.itemLabel, { color: it.danger ? c.red : c.text }]}>{it.label}</Text>
              <WgIcon name={it.icon} size={22} color={it.danger ? c.red : c.text} />
            </Tap>
            </Animated.View>
          ))}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { justifyContent: 'center', paddingHorizontal: 12, zIndex: 50 },
  stack: { gap: 10 },
  peek: { borderRadius: 14, overflow: 'hidden', maxHeight: 360 },
  peekHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: HAIR },
  peekTitle: { flex: 1, alignItems: 'center', paddingLeft: 36 },
  name: { fontFamily: F.semi, fontSize: 16, lineHeight: 20 },
  status: { fontFamily: F.regular, fontSize: 13, lineHeight: 16 },
  peekBody: { padding: 10, gap: 6, minHeight: 120, justifyContent: 'flex-end' },
  bubble: { maxWidth: '78%', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'flex-end', gap: 6, flexWrap: 'wrap' },
  mine: { alignSelf: 'flex-end', borderBottomRightRadius: 5 },
  theirs: { alignSelf: 'flex-start', borderBottomLeftRadius: 5 },
  bubbleText: { fontFamily: F.regular, fontSize: 15, lineHeight: 20, flexShrink: 1 },
  bubbleTime: { fontFamily: F.regular, fontSize: 11, lineHeight: 14 },
  none: { fontFamily: F.regular, fontSize: 14, textAlign: 'center', paddingVertical: 30 },
  menu: { width: 250, borderRadius: 13, overflow: 'hidden' },
  item: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  itemLabel: { fontFamily: F.regular, fontSize: 17 },
});
