import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { ChatRow } from '@/components/chats/ChatRow';
import { Icon } from '@/components/icons/Icon';
import type { IconName } from '@/components/icons/iconDefs';
import { Pressable } from '@/components/ui/Pressable';
import { markChatRead } from '@/p2p/engine';
import { useChats, type ChatPreview } from '@/store/chats';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { palette, radius } from '@/theme/tokens';
import { confirmAction } from '@/utils/notice';

const A = metrics.rowActions;

/** only one row open at a time (opening another closes the previous) */
let closeOpenRow: (() => void) | null = null;
/** past the open position the row resists (rubber band); a fling faster than FLING opens/closes */
const RESIST = 0.25;
const FLING = 500;
/** row spring: settles quickly without bouncing past the tiles */
const SNAP = { damping: 26, stiffness: 320, mass: 0.8 } as const;
/** unmount the tiles once the closing spring has settled */
const HIDE_AFTER_MS = 450;

type TileKey = 'mute' | 'delete' | 'read';
type Tile = { key: TileKey; label: string; icon: IconName; color: string };

/** One coloured action tile; slides in with the drag (progress 0 → 1). */
function ActionTile({ tile, progress, index, count, side, onPress }: { tile: Tile; progress: SharedValue<number>; index: number; count: number; side: 'left' | 'right'; onPress: (k: TileKey) => void }) {
  const style = useAnimatedStyle(() => {
    // tiles start stacked under the row edge and fan out to their slots
    const pitch = A.width + A.gap;
    const slot = side === 'right' ? (count - index) * pitch : -(index + 1) * pitch;
    return { transform: [{ translateX: interpolate(progress.value, [0, 1], [slot, 0], Extrapolation.CLAMP) }] };
  });
  return (
    <Animated.View style={[styles.tileWrap, style]}>
      <Pressable accessibilityLabel={tile.label} feedback="none" onPress={() => onPress(tile.key)} style={[styles.tile, { backgroundColor: tile.color }]}>
        <Icon name={tile.icon} size={A.icon} color={palette.white} secondaryColor={palette.white} />
      </Pressable>
    </Animated.View>
  );
}

/**
 * Chat / group row with swipe actions (not in Figma — Figma colours, 12/medium labels):
 * swipe left → Mute / Unmute + Delete (chats, and groups you already left); swipe right → Read (unread rows).
 * Screen readers get the same actions through the row's accessibility actions.
 */
function SwipeableChatRowImpl({ chat, onPress, me }: { chat: ChatPreview; onPress: (id: string) => void; me?: string }) {
  const { colors } = useTheme();
  const setMuted = useChats((s) => s.setMuted);
  const removeChat = useChats((s) => s.removeChat);

  const group = chat.kind === 'group';
  const canDelete = !group || chat.left;
  const right: Tile[] = [
    { key: 'mute', label: chat.muted ? 'Unmute' : 'Mute', icon: chat.muted ? 'Outline_Bell' : 'Bold_Bell', color: colors.swipeMute },
    ...(canDelete ? [{ key: 'delete' as const, label: 'Delete', icon: 'Outline_TrashBinMinimalistic2' as const, color: colors.swipeDelete }] : []),
  ];
  const left: Tile[] = chat.unread > 0 ? [{ key: 'read', label: 'Read', icon: 'Outline_CheckRead', color: colors.swipeRead }] : [];
  const a11yActions = [...left, ...right].map((t) => ({ name: t.key, label: t.label }));
  const widthOf = (n: number) => (n ? n * (A.width + A.gap) - A.gap + A.edge : 0);
  const rightW = widthOf(right.length);
  const leftW = widthOf(left.length);

  // tx < 0: right tiles showing, tx > 0: left tiles showing
  const tx = useSharedValue(0);
  const from = useSharedValue(0);
  // a drag ends with a pointer-up that web turns into a click: swallow taps during / right after a drag,
  // and a tap on an open row just closes it
  const dragAt = useRef(0);
  const isOpen = useRef(false);
  // tiles exist only while the row is (being) swiped — hidden rows must not be tappable or announced
  const [revealed, setRevealed] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideSoon = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setRevealed(false), HIDE_AFTER_MS);
  }, []);
  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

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
    // web: vertical touch drags keep scrolling the list
    // @ts-expect-error touchAction is a whitelisted handler prop that the public config type omits
    touchAction: 'pan-y',
    activeOffsetX: [-A.activate, A.activate],
    failOffsetY: [-A.activate, A.activate],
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
  const rightP = useDerivedValue(() => (rightW ? Math.min(1, Math.max(0, -tx.value / rightW)) : 0));
  const leftP = useDerivedValue(() => (leftW ? Math.min(1, Math.max(0, tx.value / leftW)) : 0));

  const press = (id: string) => {
    // the click that follows a drag's release (it may arrive after the row settled open) is not a tap;
    // dragAt is in the future while a drag is in progress
    if (Date.now() - dragAt.current < A.tapGuardMs) return;
    if (isOpen.current) {
      close();
      return;
    }
    onPress(id);
  };

  // event handler (never called during render)
  const run = (key: string) => {
    if (key === 'delete') {
      void confirmAction(
        group ? 'Delete group?' : 'Delete chat?',
        `Messages with ${chat.name} are removed from this device. This can’t be undone.`,
        'Delete',
      ).then((ok) => (ok ? removeChat(chat.id) : close()));
      return;
    }
    close();
    if (key === 'mute') setMuted(chat.id, !chat.muted);
    if (key === 'read') markChatRead(chat.id);
  };

  return (
    <View style={styles.container}>
      {revealed && right.length ? (
        <View style={[styles.actions, styles.actionsRight, { width: rightW }]}>
          {right.map((t, i) => (
            <ActionTile key={t.key} tile={t} progress={rightP} index={i} count={right.length} side="right" onPress={run} />
          ))}
        </View>
      ) : null}
      {revealed && left.length ? (
        <View style={[styles.actions, styles.actionsLeft, { width: leftW }]}>
          {left.map((t, i) => (
            <ActionTile key={t.key} tile={t} progress={leftP} index={i} count={left.length} side="left" onPress={run} />
          ))}
        </View>
      ) : null}
      <GestureDetector gesture={pan}>
        <Animated.View style={[{ backgroundColor: colors.bg }, rowStyle]}>
          <ChatRow chat={chat} onPress={press} me={me} actions={a11yActions} onAction={run} />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

export const SwipeableChatRow = memo(SwipeableChatRowImpl);

const styles = StyleSheet.create({
  container: { overflow: 'hidden' },
  actions: { position: 'absolute', top: 0, bottom: 0, flexDirection: 'row', gap: A.gap },
  actionsRight: { right: 0, paddingRight: A.edge },
  actionsLeft: { left: 0, paddingLeft: A.edge },
  tileWrap: { width: A.width },
  tile: { flex: 1, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
