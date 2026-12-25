/**
 * Telegram message bubble (Figma "Telegram Chat"): rounded 17 pt bubble with a curved tail on the last
 * message of a run, time + ticks tucked into the last line, reply quote with accent bar, group sender
 * names in avatar colours. New messages fly in from their side; swipe a bubble left to reply.
 */
import * as Haptics from 'expo-haptics';
import { memo, useEffect } from 'react';
import { Platform, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Path } from 'react-native-svg';

import type { CallLog, MessageStatus } from '@/store/types';
import { durationText } from '@/calls/history';
import { placeCall } from '@/calls/start';
import { formatTime } from '@/utils/format';
import { WgIcon } from '@/wegram/Icon';
import { usePop } from '@/wegram/motion';
import { avatarGradient, F, useWg } from '@/wegram/theme';
import { Tap, WgAvatar } from '@/wegram/ui';

export type BubbleItem = {
  id: string;
  text: string;
  ts: number;
  mine: boolean;
  status?: MessageStatus;
  from: string;
  senderName?: string;
  replyTo?: { id: string; text: string; name: string };
  forwardedFrom?: string;
  /** call history entry (tap to call back) */
  call?: CallLog;
  chatId?: string;
};

type Props = {
  m: BubbleItem;
  first: boolean;
  last: boolean;
  group: boolean;
  fontSize: number;
  showTicks: boolean;
  animateIn?: boolean;
  flash?: number;
  selected?: boolean;
  onLongPress: (m: BubbleItem, pageY: number) => void;
  onQuotePress?: (id: string) => void;
  onRetry?: (id: string) => void;
  /** swipe-left-to-reply (omit to disable) */
  onReply?: (m: BubbleItem) => void;
};

/** how far a bubble must be dragged left to trigger a reply */
const REPLY_AT = 64;

function Tail({ color, mine }: { color: string; mine: boolean }) {
  return (
    <View style={[styles.tail, mine ? styles.tailMine : styles.tailTheirs]} pointerEvents="none">
      <Svg width={12} height={17} viewBox="0 0 12 17" style={mine ? undefined : styles.mirror}>
        <Path d="M0 0 L0 17 L11.5 17 C7.5 16.2 4.6 13 4 8 L4 0 Z" fill={color} />
      </Svg>
    </View>
  );
}

function BubbleImpl({ m, first, last, group, fontSize, showTicks, animateIn, flash = 0, selected, onLongPress, onQuotePress, onRetry, onReply }: Props) {
  const c = useWg();
  const bg = m.mine ? c.outBubble : c.inBubble;
  const fg = m.mine ? c.outText : c.inText;
  const meta = m.mine ? c.outMeta : c.inMeta;
  const time = formatTime(m.ts);
  const senderColor = avatarGradient(m.from)[1];
  const showName = group && !m.mine && first;
  const call = m.call;
  const missedCall = !!call && call.dir === 'in' && call.result === 'missed';
  const ticks = m.mine && showTicks && m.status && m.status !== 'failed' && !call;
  const tickColor = c.scheme === 'dark' ? c.accent : c.outTick;

  const glow = useSharedValue(0);
  useEffect(() => {
    if (flash) glow.set(withSequence(withTiming(1, { duration: 180 }), withTiming(1, { duration: 500 }), withTiming(0, { duration: 500 })));
  }, [flash, glow]);
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));

  // new message: rises in from its own side. Driven by a shared value, not a layout `entering`
  // animation — list cells are recycled and measured, and layout animations confuse both.
  const mine = m.mine;
  const enter = useSharedValue(animateIn ? 0 : 1);
  useEffect(() => {
    if (!animateIn) return enter.set(1);
    enter.set(0);
    enter.set(withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) }));
  }, [m.id, animateIn, enter]);
  const enterStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, enter.value * 1.7),
    transform: [{ translateY: (1 - enter.value) * 18 }, { translateX: (1 - enter.value) * (mine ? 14 : -14) }],
  }));
  const tickPop = usePop(m.id, m.status === 'read' ? 3 : m.status === 'delivered' ? 2 : m.status === 'sent' ? 1 : 0);

  // swipe left → reply arrow grows in at the right edge; crossing the threshold ticks the haptic
  const tx = useSharedValue(0);
  const armed = useSharedValue(0);
  const buzz = () => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };
  const reply = () => onReply?.(m);
  const pan = usePanGesture({
    // @ts-expect-error touchAction is a whitelisted handler prop that the public config type omits
    touchAction: 'pan-y',
    enabled: !!onReply && !call,
    activeOffsetX: [-14, 14],
    failOffsetY: [-10, 10],
    onUpdate: (e) => {
      'worklet';
      const raw = Math.min(0, e.translationX);
      tx.set(raw < -REPLY_AT ? -REPLY_AT + (raw + REPLY_AT) * 0.3 : raw);
      const on = raw <= -REPLY_AT ? 1 : 0;
      if (on !== armed.get()) {
        armed.set(on);
        if (on) scheduleOnRN(buzz);
      }
    },
    onDeactivate: () => {
      'worklet';
      if (armed.get()) scheduleOnRN(reply);
      armed.set(0);
      tx.set(withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) }));
    },
  });
  const slideStyle = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value }] }));
  const arrowStyle = useAnimatedStyle(() => {
    const p = interpolate(-tx.value, [16, REPLY_AT], [0, 1], Extrapolation.CLAMP);
    return { opacity: p, transform: [{ scale: 0.5 + 0.5 * p }] };
  });

  const longPress = (e: GestureResponderEvent) => onLongPress(m, e.nativeEvent.pageY);
  const radiusStyle = m.mine
    ? { borderTopRightRadius: first ? 17 : 6, borderBottomRightRadius: last ? 4 : 6 }
    : { borderTopLeftRadius: first ? 17 : 6, borderBottomLeftRadius: last ? 4 : 6 };

  const body = (
    <View style={[styles.row, m.mine ? styles.rowMine : styles.rowTheirs, { marginTop: first ? 6 : 2 }]}>
      {group && !m.mine ? <View style={styles.avatarSlot}>{last ? <WgAvatar id={m.from} name={m.senderName ?? '?'} size={34} /> : null}</View> : null}
      {m.mine && m.status === 'failed' ? (
        <Tap accessibilityLabel="Message not sent. Retry" onPress={() => onRetry?.(m.id)} style={[styles.failed, { backgroundColor: c.red }]}>
          <Text style={styles.failedText}>!</Text>
        </Tap>
      ) : null}
      <View style={styles.bubbleWrap}>
        {last ? <Tail color={bg} mine={m.mine} /> : null}
        <Tap
          accessibilityLabel={`${m.mine ? 'You' : (m.senderName ?? 'Message')}: ${m.text}. ${time}${ticks ? (m.status === 'read' ? ', read' : ', sent') : ''}`}
          accessibilityRole="button"
          onLongPress={longPress}
          onPress={call && m.chatId ? () => void placeCall(m.chatId!, call.video) : undefined}
          style={[styles.bubble, radiusStyle, { backgroundColor: bg }, selected ? styles.selected : null]}>
          <View>
            {showName ? <Text numberOfLines={1} style={[styles.sender, { color: senderColor }]}>{m.senderName}</Text> : null}
            {m.forwardedFrom ? <Text numberOfLines={1} style={[styles.fwd, { color: m.mine ? c.outMeta : c.accent }]}>Forwarded from {m.forwardedFrom}</Text> : null}
            {m.replyTo ? (
              <Tap accessibilityLabel={`Reply to ${m.replyTo.name}: ${m.replyTo.text}`} onPress={() => onQuotePress?.(m.replyTo!.id)} style={[styles.quote, { backgroundColor: m.mine ? (c.scheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(79,174,78,0.12)') : c.scheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,122,255,0.08)' }]}>
                <View style={[styles.quoteBar, { backgroundColor: m.mine && c.scheme === 'light' ? c.outTick : c.accent }]} />
                <View style={styles.quoteText}>
                  <Text numberOfLines={1} style={[styles.quoteName, { color: m.mine && c.scheme === 'light' ? c.outTick : c.accent }]}>{m.replyTo.name}</Text>
                  <Text numberOfLines={1} style={[styles.quoteBody, { color: fg }]}>{m.replyTo.text}</Text>
                </View>
              </Tap>
            ) : null}
            {call ? (
              <View style={styles.callRow}>
                <View style={styles.callText}>
                  <Text style={[styles.callTitle, { color: fg }]}>{m.text}</Text>
                  <View style={styles.callSub}>
                    <WgIcon name={call.dir === 'in' ? 'arrowIn' : 'arrowOut'} size={13} color={missedCall ? c.red : m.mine ? c.outTick : '#34C759'} width={2} />
                    <Text style={[styles.callMeta, { color: meta }]}>
                      {time}
                      {call.dur ? `, ${durationText(call.dur)}` : ''}
                    </Text>
                  </View>
                </View>
                <WgIcon name={call.video ? 'video' : 'phone'} size={26} color={m.mine ? c.outTick : c.accent} />
              </View>
            ) : (
            <Text style={[styles.text, { color: fg, fontSize, lineHeight: Math.round(fontSize * 1.3) }]} selectable={false}>
              {m.text}
              <Text style={styles.spacer}>{`\u2002${time}${ticks ? '\u2007\u2007\u2007' : ''}`}</Text>
            </Text>
            )}
            {call ? null : (
            <View style={styles.meta} pointerEvents="none">
              <Text style={[styles.time, { color: meta }]}>{time}</Text>
              {ticks ? (
                <Animated.View style={tickPop}>
                  <WgIcon name={m.status === 'read' ? 'doubleCheck' : m.status === 'sending' ? 'clock' : 'check'} size={16} color={m.status === 'sending' ? meta : tickColor} width={1.9} />
                </Animated.View>
              ) : null}
            </View>
            )}
          </View>
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glow, glowStyle]} />
        </Tap>
      </View>
    </View>
  );
  const swipeable = onReply && !call ? (
    <View>
      <Animated.View pointerEvents="none" style={[styles.replyArrow, { backgroundColor: c.datePill }, arrowStyle]}>
        <WgIcon name="reply" size={18} color="#FFFFFF" />
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={slideStyle}>{body}</Animated.View>
      </GestureDetector>
    </View>
  ) : (
    body
  );
  return <Animated.View style={enterStyle}>{swipeable}</Animated.View>;
}

export const WgBubble = memo(BubbleImpl);

const styles = StyleSheet.create({
  callRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 2, paddingRight: 2 },
  callText: { flexShrink: 1 },
  callTitle: { fontFamily: F.medium, fontSize: 16, lineHeight: 21 },
  callSub: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 1 },
  callMeta: { fontFamily: F.regular, fontSize: 13, lineHeight: 17 },
  row: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 8 },
  rowMine: { justifyContent: 'flex-end', paddingLeft: 60 },
  rowTheirs: { justifyContent: 'flex-start', paddingRight: 60 },
  avatarSlot: { width: 34, marginRight: 6 },
  bubbleWrap: { flexShrink: 1, position: 'relative' },
  bubble: { borderRadius: 17, paddingHorizontal: 10, paddingTop: 6, paddingBottom: 6, overflow: 'hidden' },
  selected: { opacity: 0.85 },
  tail: { position: 'absolute', bottom: 0 },
  tailMine: { right: -7 },
  tailTheirs: { left: -7 },
  mirror: { transform: [{ scaleX: -1 }] },
  sender: { fontFamily: F.semi, fontSize: 14, lineHeight: 18, marginBottom: 1 },
  fwd: { fontFamily: F.regular, fontSize: 13, lineHeight: 17, marginBottom: 2 },
  quote: { flexDirection: 'row', borderRadius: 6, overflow: 'hidden', marginBottom: 4, marginTop: 1 },
  quoteBar: { width: 3 },
  quoteText: { paddingHorizontal: 7, paddingVertical: 3, flexShrink: 1 },
  quoteName: { fontFamily: F.semi, fontSize: 14, lineHeight: 18 },
  quoteBody: { fontFamily: F.regular, fontSize: 14, lineHeight: 18 },
  text: { fontFamily: F.regular },
  spacer: { color: 'transparent', fontSize: 12, fontFamily: F.regular },
  meta: { position: 'absolute', right: -2, bottom: -2, flexDirection: 'row', alignItems: 'center', gap: 2 },
  time: { fontFamily: F.regular, fontSize: 12, lineHeight: 15 },
  glow: { backgroundColor: 'rgba(255,255,255,0.35)' },
  replyArrow: { position: 'absolute', right: 14, bottom: 6, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  failed: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginRight: 6, marginBottom: 4 },
  failedText: { color: '#FFFFFF', fontFamily: F.bold, fontSize: 14, lineHeight: 16 },
});
