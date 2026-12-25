/**
 * Telegram chat-list row (Figma "Telegram Chats"): 62 pt gradient avatar, name + muted icon, time / ticks,
 * 2-line preview (groups: sender line), unread badge or pin. Swipe left → Mute · Delete · Archive,
 * swipe right → Unread/Read · Pin (Figma swipe states). Long-press → preview menu (Chat Modal frame).
 */
import * as Haptics from 'expo-haptics';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { ChatPreview } from '@/store/chats';
import type { MessageStatus } from '@/store/types';
import { listStamp } from '@/wegram/format';
import { TypingLabel, usePop } from '@/wegram/motion';
import { WgIcon, type WgIconName } from '@/wegram/Icon';
import { F, useWg } from '@/wegram/theme';
import { Badge, HAIR, Tap, WgAvatar } from '@/wegram/ui';
import { Rise, Swap } from '@/motion/kit';

export const ROW_H = 76;
const ACTION_W = 74;
const ACTIVATE = 12;
const FLING = 500;
const RESIST = 0.25;
const SNAP = { damping: 26, stiffness: 320, mass: 0.8 } as const;
const TAP_GUARD_MS = 350;

let closeOpenRow: (() => void) | null = null;

export type RowAction = 'mute' | 'delete' | 'archive' | 'unread' | 'read' | 'pin' | 'unpin' | 'unarchive';
type ActionDef = { key: RowAction; label: string; icon: WgIconName; color: string };

export type RowModel = {
  chat: ChatPreview;
  /** preview text (already privacy-filtered) */
  preview: string;
  /** groups: sender of the last message */
  sender?: string;
  lastMine?: MessageStatus;
  pinned: boolean;
  archived: boolean;
  marked: boolean;
  saved?: boolean;
};

function Tick({ status }: { status: MessageStatus }) {
  const c = useWg();
  if (status === 'failed') return <View style={[styles.failed, { backgroundColor: c.red }]}><Text style={styles.failedText}>!</Text></View>;
  if (status === 'sending') return <WgIcon name="clock" size={15} color={c.textSecondary} />;
  return <WgIcon name={status === 'read' ? 'doubleCheck' : 'check'} size={17} color={c.scheme === 'dark' ? c.accent : c.listTick} width={1.9} />;
}

function ActionBlock({ a, progress, index, count, side, onPress }: { a: ActionDef; progress: SharedValue<number>; index: number; count: number; side: 'left' | 'right'; onPress: (k: RowAction) => void }) {
  const style = useAnimatedStyle(() => {
    const slot = side === 'right' ? (count - index) * ACTION_W : -(index + 1) * ACTION_W;
    return { transform: [{ translateX: interpolate(progress.value, [0, 1], [slot * 0.6, 0], Extrapolation.CLAMP) }] };
  });
  return (
    <Animated.View style={[styles.actionWrap, { backgroundColor: a.color }, style]}>
      <Tap accessibilityLabel={a.label} onPress={() => onPress(a.key)} style={styles.action}>
        <WgIcon name={a.icon} size={26} color="#FFFFFF" width={1.7} />
        <Text style={styles.actionLabel}>{a.label}</Text>
      </Tap>
    </Animated.View>
  );
}

function RowImpl({ m, onPress, onLongPress, onAction, selecting, selected }: { m: RowModel; onPress: (id: string) => void; onLongPress?: (id: string) => void; onAction: (id: string, a: RowAction) => void; selecting?: boolean; selected?: boolean }) {
  const c = useWg();
  const { chat } = m;
  const group = chat.kind === 'group';
  const unread = chat.unread;

  const right: ActionDef[] = m.saved
    ? [{ key: 'delete', label: 'Clear', icon: 'trash', color: c.swipeDelete }]
    : [
        { key: 'mute', label: chat.muted ? 'Unmute' : 'Mute', icon: chat.muted ? 'unmute' : 'muted', color: c.swipeMute },
        ...(!group || chat.left ? [{ key: 'delete' as const, label: 'Delete', icon: 'trash' as const, color: c.swipeDelete }] : []),
        m.archived ? { key: 'unarchive', label: 'Unarchive', icon: 'unarchive', color: c.swipeArchive } : { key: 'archive', label: 'Archive', icon: 'archive', color: c.swipeArchive },
      ];
  const left: ActionDef[] = [
    ...(m.saved ? [] : [unread > 0 || m.marked ? { key: 'read' as const, label: 'Read', icon: 'read' as const, color: c.swipeUnread } : { key: 'unread' as const, label: 'Unread', icon: 'unread' as const, color: c.swipeUnread }]),
    ...(m.archived ? [] : [m.pinned ? { key: 'unpin' as const, label: 'Unpin', icon: 'unpin' as const, color: c.swipePin } : { key: 'pin' as const, label: 'Pin', icon: 'pin' as const, color: c.swipePin }]),
  ];
  const rightW = right.length * ACTION_W;
  const leftW = left.length * ACTION_W;

  const tx = useSharedValue(0);
  const from = useSharedValue(0);
  const dragAt = useRef(0);
  const isOpen = useRef(false);
  const [revealed, setRevealed] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideSoon = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setRevealed(false), 450);
  }, []);
  useEffect(() => () => void (hideTimer.current && clearTimeout(hideTimer.current)), []);
  const close = useCallback(() => {
    tx.set(withSpring(0, SNAP));
    isOpen.current = false;
    hideSoon();
  }, [tx, hideSoon]);
  const onDragStart = useCallback(() => {
    dragAt.current = Number.MAX_SAFE_INTEGER;
    if (hideTimer.current) clearTimeout(hideTimer.current);
    setRevealed(true);
    if (closeOpenRow && closeOpenRow !== close) closeOpenRow();
  }, [close]);
  const onSettle = useCallback(
    (open: boolean) => {
      dragAt.current = Date.now();
      isOpen.current = open;
      closeOpenRow = open ? close : closeOpenRow === close ? null : closeOpenRow;
      if (open && Platform.OS !== 'web') void Haptics.selectionAsync();
      if (!open) hideSoon();
    },
    [close, hideSoon],
  );
  const pan = usePanGesture({
    // @ts-expect-error touchAction is a whitelisted handler prop that the public config type omits
    touchAction: 'pan-y',
    enabled: !selecting,
    activeOffsetX: [-ACTIVATE, ACTIVATE],
    failOffsetY: [-ACTIVATE, ACTIVATE],
    onActivate: () => {
      'worklet';
      from.set(tx.get());
      scheduleOnRN(onDragStart);
    },
    onUpdate: (e) => {
      'worklet';
      let x = from.get() + e.translationX;
      if (x < -rightW) x = -rightW + (x + rightW) * RESIST;
      if (x > leftW) x = leftW + (x - leftW) * RESIST;
      tx.set(x);
    },
    onDeactivate: (e) => {
      'worklet';
      const x = tx.get();
      const v = e.velocityX;
      let to = 0;
      if (rightW && (x < -rightW / 2 || (v < -FLING && x < 0))) to = -rightW;
      else if (leftW && (x > leftW / 2 || (v > FLING && x > 0))) to = leftW;
      if ((to < 0 && v > FLING) || (to > 0 && v < -FLING)) to = 0;
      tx.set(withSpring(to, SNAP));
      scheduleOnRN(onSettle, to !== 0);
    },
  });
  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value }] }));
  const badgePop = usePop(chat.id, unread);
  const rightP = useDerivedValue(() => (rightW ? Math.min(1, Math.max(0, -tx.value / rightW)) : 0));
  const leftP = useDerivedValue(() => (leftW ? Math.min(1, Math.max(0, tx.value / leftW)) : 0));

  const press = () => {
    if (Date.now() - dragAt.current < TAP_GUARD_MS) return;
    if (isOpen.current) return close();
    onPress(chat.id);
  };
  const run = (a: RowAction) => {
    close();
    onAction(chat.id, a);
  };

  const title = m.saved ? 'Saved Messages' : chat.name;
  const stamp = chat.last ? listStamp(chat.last.ts) : '';
  const typing = chat.typing && !m.saved;
  const a11y = [title, chat.muted ? 'muted' : '', unread ? `${unread} unread` : m.marked ? 'marked unread' : '', m.pinned ? 'pinned' : '', typing ? 'typing' : m.preview].filter(Boolean).join(', ');

  return (
    <View style={styles.container}>
      {revealed ? (
        <>
          <View style={[styles.actions, styles.actionsRight, { width: rightW }]}>
            {right.map((a, i) => <ActionBlock key={a.key} a={a} progress={rightP} index={i} count={right.length} side="right" onPress={run} />)}
          </View>
          <View style={[styles.actions, styles.actionsLeft, { width: leftW }]}>
            {left.map((a, i) => <ActionBlock key={a.key} a={a} progress={leftP} index={i} count={left.length} side="left" onPress={run} />)}
          </View>
        </>
      ) : null}
      <GestureDetector gesture={pan}>
        <Animated.View style={[{ backgroundColor: m.pinned && !m.archived ? (c.scheme === 'dark' ? '#0E0E0F' : '#F7F7F7') : c.list }, rowStyle]}>
          <Tap
            testID={`wg-row-${title}`}
            accessibilityLabel={a11y}
            accessibilityState={selecting ? { selected: !!selected } : undefined}
            onPress={press}
            onLongPress={onLongPress ? () => onLongPress(chat.id) : undefined}
            highlight={c.cellPressed}
            style={styles.row}>
            {selecting ? (
              <View style={[styles.select, { borderColor: selected ? c.accent : c.textSecondary, backgroundColor: selected ? c.accent : 'transparent' }]}>
                {selected ? <WgIcon name="check" size={14} color="#FFFFFF" width={3} /> : null}
              </View>
            ) : null}
            <WgAvatar id={chat.id} name={chat.name} size={62} avatar={chat.avatar} uri={undefined} saved={m.saved} group={group} online={!group && !m.saved && chat.presence === 'online'} />
            <View style={styles.body}>
              <View style={styles.top}>
                <View style={styles.nameWrap}>
                  {group ? <WgIcon name="newGroup" size={16} color={c.text} width={1.9} /> : null}
                  <Text numberOfLines={1} style={[styles.name, { color: c.text }]}>{title}</Text>
                  {chat.muted ? <Rise from={0.3} dy={0} duration={220}><WgIcon name="muted" size={14} color={c.textSecondary} width={1.8} /></Rise> : null}
                </View>
                {m.lastMine ? <Tick status={m.lastMine} /> : null}
                <Text style={[styles.time, { color: c.textSecondary }]}>{stamp}</Text>
              </View>
              <View style={styles.bottom}>
                <View style={styles.previewWrap}>
                  <Swap k={typing ? 'typing' : `p:${m.sender ?? ''}:${m.preview}`}>
                    {typing ? (
                      <TypingLabel color={c.accent} textStyle={styles.preview} />
                    ) : (
                      <>
                        {m.sender ? <Text numberOfLines={1} style={[styles.sender, { color: c.text }]}>{m.sender}</Text> : null}
                        <Text numberOfLines={m.sender ? 1 : 2} style={[styles.preview, { color: c.textSecondary }]}>{m.preview}</Text>
                      </>
                    )}
                  </Swap>
                </View>
                {unread > 0 ? <Animated.View style={badgePop}><Badge n={unread} muted={chat.muted} /></Animated.View> : m.marked ? <Rise from={0.2} dy={0} duration={220}><Badge n={0} dot muted={chat.muted} /></Rise> : m.pinned && !m.archived ? <Rise from={0.3} dy={0} duration={240}><WgIcon name="pinSmall" size={18} color={c.textSecondary} /></Rise> : null}
              </View>
              <View style={[styles.sep, { backgroundColor: c.sep }]} />
            </View>
          </Tap>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

export const WgChatRow = memo(RowImpl);

const styles = StyleSheet.create({
  container: { overflow: 'hidden' },
  actions: { position: 'absolute', top: 0, bottom: 0, flexDirection: 'row' },
  actionsRight: { right: 0 },
  actionsLeft: { left: 0 },
  actionWrap: { width: ACTION_W },
  action: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  actionLabel: { color: '#FFFFFF', fontFamily: F.medium, fontSize: 13 },
  row: { height: ROW_H, flexDirection: 'row', alignItems: 'center', paddingLeft: 8 },
  select: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, marginRight: 8, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, height: ROW_H, paddingLeft: 10, paddingRight: 12, paddingTop: 8 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  nameWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 0 },
  name: { flexShrink: 1, fontFamily: F.semi, fontSize: 16, lineHeight: 21 },
  time: { fontFamily: F.regular, fontSize: 14, lineHeight: 18, marginLeft: 2 },
  bottom: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingBottom: 8 },
  previewWrap: { flex: 1, minWidth: 0 },
  sender: { fontFamily: F.regular, fontSize: 15, lineHeight: 19 },
  preview: { fontFamily: F.regular, fontSize: 15, lineHeight: 19 },
  sep: { position: 'absolute', left: 10, right: 0, bottom: 0, height: HAIR },
  failed: { width: 15, height: 15, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  failedText: { color: '#FFFFFF', fontFamily: F.bold, fontSize: 11, lineHeight: 13 },
});
