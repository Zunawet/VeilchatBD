import { memo, useCallback, useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View, type AccessibilityActionEvent, type GestureResponderEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { IconName } from '@/components/icons/iconDefs';

import { Icon } from '@/components/icons/Icon';
import { WgIcon } from '@/wegram/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { useEnterStyle } from '@/components/motion/LayoutSafeEnter';
import { Pulse } from '@/components/motion/Pulse';
import { Bump } from '@/motion/kit';
import { Text } from '@/components/ui/Text';
import { DatePill } from '@/components/chat/DatePill';
import { ReplyQuote } from '@/components/chat/ReplyQuote';
import { durationText } from '@/calls/history';
import { placeCall } from '@/calls/start';
import { useChats } from '@/store/chats';
import type { Message, MessageStatus } from '@/store/types';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { motion, springs, curves } from '@/theme/motion';
import { formatTime } from '@/utils/format';
import { shadows } from '@/theme/tokens';
import { bubbleLook as BL } from '@/theme/wallpaper';

const B = metrics.conversation.bubble;
const G = metrics.conversation.group;
const S = metrics.swipeReply;
const M = metrics.messageMenu;

/** past the trigger the drag resists (rubber band) up to S.max */
const RESIST = 0.35;

const buzz = () => {
  if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
};

/** Figma shows one "Check Read" tick; the other delivery states reuse it with lower emphasis. */
const TICK: Record<MessageStatus, { icon: IconName; emphasis: 'dim' | 'meta' | 'strong' | 'danger' }> = {
  sending: { icon: 'Outline_ClockCircle', emphasis: 'dim' },
  sent: { icon: 'Outline_CheckRead', emphasis: 'dim' },
  delivered: { icon: 'Outline_CheckRead', emphasis: 'meta' },
  read: { icon: 'Outline_CheckRead', emphasis: 'strong' },
  failed: { icon: 'Outline_DangerCircle', emphasis: 'danger' },
};

const STATUS_LABEL: Record<MessageStatus, string> = {
  sending: 'sending',
  sent: 'sent',
  delivered: 'delivered',
  read: 'read',
  failed: 'not delivered',
};

/** "Texting" — incoming (white, square bottom-left) / outgoing (blue, square bottom-right). */
function BubbleImpl({
  message,
  mine,
  spacing,
  onRetry,
  animateIn = false,
  group = false,
  showSender = false,
  outColor,
  dateLabel,
  onReply,
  onMenu,
  onQuotePress,
  selected = false,
  flash = 0,
  tail = true,
}: {
  message: Message;
  mine: boolean;
  spacing: number;
  onRetry?: (id: string) => void;
  animateIn?: boolean;
  /** group chat: incoming bubbles are indented under the sender avatar */
  group?: boolean;
  /** first bubble of a sender's run: avatar + name row above */
  showSender?: boolean;
  /** Custom Color Chat override for outgoing bubbles */
  outColor?: string;
  /** first message of a calendar day: date separator above */
  dateLabel?: string;
  /** swipe right / menu Reply */
  onReply?: (m: Message) => void;
  /** long-press: open the message menu at this window y */
  onMenu?: (m: Message, pageY: number) => void;
  /** tap on the quoted message */
  onQuotePress?: (id: string) => void;
  /** long-pressed (menu open for this message) */
  selected?: boolean;
  /** bumped to flash the row (jumped to from a quote) */
  flash?: number;
  /** last bubble of a run: pointed tail at the bottom corner (others get a small rounded corner) */
  tail?: boolean;
}) {
  const { colors } = useTheme();
  const time = formatTime(message.ts);
  const label = `${mine ? 'You' : (message.senderName ?? 'They')} said: ${message.text ?? ''}. ${time}${mine ? `, ${STATUS_LABEL[message.status]}` : ''}`;
  const call = message.kind === 'call' ? message.call : undefined;
  const missedCall = !!call && call.dir === 'in' && call.result === 'missed';
  const failed = mine && message.status === 'failed' && !call;
  const tick = TICK[message.status];
  const dir = mine ? 1 : -1;
  // layout-safe entrance (see LayoutSafeEnter) — slides in from below and from its own side
  const enterStyle = useEnterStyle({ animate: animateIn, duration: motion.bubble, dx: dir * motion.bubbleOffset, dy: motion.bubbleOffset, scaleFrom: motion.bubbleFrom, easing: curves.outBack });
  const tickColor = tick.emphasis === 'danger' ? colors.danger : tick.emphasis === 'strong' ? colors.onPrimary : colors.bubbleOutMeta;

  // ---- swipe right to reply (not in Figma): the bubble follows the finger, a reply disc fades in on the left
  const dx = useSharedValue(0);
  const armed = useSharedValue(false);
  const reply = useCallback(() => onReply?.(message), [onReply, message]);
  const pan = usePanGesture({
    enabled: !!onReply && !call,
    // web: let the browser keep vertical touch scrolling (set on the gesture itself — a detector-level prop is reset on config updates)
    // @ts-expect-error touchAction is a whitelisted handler prop that the public config type omits
    touchAction: 'pan-y',
    activeOffsetX: [-S.activate, S.activate],
    failOffsetY: [-S.failY, S.failY],
    onUpdate: (e) => {
      'worklet';
      const t = Math.max(0, e.translationX);
      const x = t < S.trigger ? t : Math.min(S.max, S.trigger + (t - S.trigger) * RESIST);
      dx.value = x;
      if (!armed.value && x >= S.trigger) {
        armed.value = true;
        scheduleOnRN(buzz);
      } else if (armed.value && x < S.trigger) armed.value = false;
    },
    onFinalize: (e) => {
      'worklet';
      if (armed.value && !e.canceled) scheduleOnRN(reply);
      armed.value = false;
      dx.value = withSpring(0, springs.pop);
    },
  });
  const dragStyle = useAnimatedStyle(() => ({ transform: [{ translateX: dx.value }] }));
  const hintStyle = useAnimatedStyle(() => {
    const p = interpolate(dx.value, [S.hintFrom, S.trigger], [0, 1], Extrapolation.CLAMP);
    return { opacity: p, transform: [{ scale: 0.6 + 0.4 * p }] };
  });

  // ---- highlight: long-pressed (selected) or jumped to from a quote (flash)
  const glow = useSharedValue(0);
  useEffect(() => {
    if (flash) glow.set(withSequence(withTiming(1, { duration: motion.menu }), withTiming(1, { duration: motion.highlight }), withTiming(0, { duration: motion.fade })));
  }, [flash, glow]);
  useEffect(() => {
    glow.set(withTiming(selected ? 1 : 0, { duration: motion.menu }));
  }, [selected, glow]);
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));

  const openMenu = (e: GestureResponderEvent) => {
    if (!onMenu) return;
    buzz();
    onMenu(message, e.nativeEvent.pageY);
  };
  const onA11yAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'activate' && failed) onRetry?.(message.id);
    if (e.nativeEvent.actionName === 'longpress') onMenu?.(message, 0);
    if (e.nativeEvent.actionName === 'reply') onReply?.(message);
  };
  const a11yActions = [
    ...(failed ? [{ name: 'activate', label: 'Retry' }] : []),
    ...(onMenu ? [{ name: 'longpress', label: 'Message options' }] : []),
    ...(onReply ? [{ name: 'reply', label: 'Reply' }] : []),
  ];

  return (
    // static root = the row FlashList measures; the entrance transform runs on the inner view
    <View style={{ paddingTop: dateLabel ? metrics.datePill.top : spacing }}>
    {dateLabel ? (
      <View style={{ marginBottom: B.groupGap }}>
        <DatePill label={dateLabel} />
      </View>
    ) : null}
    <View>
    <Animated.View pointerEvents="none" style={[styles.glow, { backgroundColor: colors.selectedRow }, glowStyle]} />
    <Animated.View pointerEvents="none" style={[styles.hint, { backgroundColor: colors.replyHintBg }, hintStyle]}>
      <View style={styles.mirror}>
        <Icon name="Bold_Forward" size={S.hintIcon} color={colors.replyHintIcon} />
      </View>
    </Animated.View>
    <GestureDetector gesture={pan}>
    <Animated.View style={dragStyle}>
    <Animated.View style={[mine ? styles.originOut : styles.originIn, enterStyle]}>
    {group && !mine && showSender ? (
      <View style={styles.sender} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <SenderAvatar peerId={message.from} name={message.senderName ?? ''} />
        <Text variant="12/regular" color="senderName" numberOfLines={1} style={styles.senderName}>
          {message.senderName}
        </Text>
      </View>
    ) : null}
    <Pressable
      accessibilityLabel={failed ? `${label}. Double tap to retry` : label}
      accessibilityRole={failed ? 'button' : 'text'}
      accessibilityHint={onMenu ? 'Double tap and hold for reply, copy and delete' : undefined}
      accessibilityActions={a11yActions}
      onAccessibilityAction={onA11yAction}
      onPress={failed ? () => onRetry?.(message.id) : call ? () => void placeCall(message.chatId, call.video) : undefined}
      onLongPress={onMenu ? openMenu : undefined}
      delayLongPress={M.longPress}
      style={[
        styles.bubble,
        mine ? styles.out : styles.in,
        group && !mine ? styles.indent : null,
        tail ? null : mine ? styles.outRun : styles.inRun,
        mine ? (outColor ? { backgroundColor: outColor } : null) : { backgroundColor: colors.bubbleIn, boxShadow: BL.inShadow },
      ]}>
      {mine && !outColor ? (
        <LinearGradient pointerEvents="none" colors={BL.outGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.grad, tail ? null : styles.outRun]} />
      ) : null}
      {tail ? <Tail mine={mine} color={mine ? (outColor ?? BL.outGradient[BL.outGradient.length - 1]) : colors.bubbleIn} /> : null}
      {message.replyTo ? (
        <View style={styles.quote}>
          <ReplyQuote quote={message.replyTo} tone={mine ? 'out' : 'in'} onPress={onQuotePress ? () => onQuotePress(message.replyTo!.id) : undefined} />
        </View>
      ) : null}
      {call ? (
        <View style={styles.callRow}>
          <View style={[styles.callDisc, { backgroundColor: missedCall ? colors.danger : mine ? 'rgba(255,255,255,0.22)' : colors.accent }]}>
            <WgIcon name={call.video ? 'video' : 'phoneFill'} size={17} color="#FFFFFF" />
          </View>
          <View style={styles.callText}>
            <Text variant="16/medium" color={mine ? 'bubbleOutText' : 'bubbleInText'} style={missedCall ? { color: colors.danger } : null}>
              {message.text}
            </Text>
            {call.dur ? (
              <Text variant="12/regular" color={mine ? 'bubbleOutMeta' : 'bubbleInMeta'}>
                {durationText(call.dur)}
              </Text>
            ) : null}
          </View>
        </View>
      ) : (
      <Text variant="16/regular" color={mine ? 'bubbleOutText' : 'bubbleInText'} style={mine ? styles.textOut : null}>
        {message.text}
      </Text>
      )}
      <View style={[styles.meta, mine ? styles.metaOut : null]}>
        <Text variant="12/regular" color={mine ? 'bubbleOutMeta' : 'bubbleInMeta'}>
          {time}
        </Text>
        {/* Figma has a single "Check Read" tick for every outgoing message — other states pending design (PLAN Q-ticks). */}
        {mine && !call ? (
          <Bump value={message.status} to={1.3} style={[styles.tick, tick.emphasis === 'dim' ? styles.dim : null]}>
            <Pulse active={message.status === 'sending'}>
              <Icon name={tick.icon} size={B.tick} color={tickColor} />
            </Pulse>
          </Bump>
        ) : null}
      </View>
    </Pressable>
    </Animated.View>
    </Animated.View>
    </GestureDetector>
    </View>
    </View>
  );
}

export const Bubble = memo(BubbleImpl);

/** messenger-style curved tail hanging off the bubble's square bottom corner */
function Tail({ mine, color }: { mine: boolean; color: string }) {
  const d = mine ? `M0 0 C0.5 ${BL.tailH * 0.55} ${BL.tailW * 0.45} ${BL.tailH * 0.85} ${BL.tailW} ${BL.tailH} H0 Z` : `M${BL.tailW} 0 C${BL.tailW - 0.5} ${BL.tailH * 0.55} ${BL.tailW * 0.55} ${BL.tailH * 0.85} 0 ${BL.tailH} H${BL.tailW} Z`;
  return (
    <View pointerEvents="none" style={[styles.tail, mine ? styles.tailOut : styles.tailIn]}>
      <Svg width={BL.tailW} height={BL.tailH}>
        <Path d={d} fill={color} />
      </Svg>
    </View>
  );
}

/** group sender: the contact's photo when we know them (Figma), otherwise initials */
function SenderAvatar({ peerId, name }: { peerId: string; name: string }) {
  const avatar = useChats((s) => s.chats.find((c) => c.id === peerId)?.avatar);
  return <Avatar avatar={avatar} name={name} size={G.avatar} />;
}

const styles = StyleSheet.create({
  callRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 4 },
  callDisc: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  callText: { flexShrink: 1 },
  bubble: {
    maxWidth: B.maxWidth,
    paddingHorizontal: B.padX,
    paddingVertical: B.padY,
    borderRadius: B.radius,
    marginHorizontal: metrics.frame.margin,
  },
  in: { alignSelf: 'flex-start', borderBottomLeftRadius: 0 },
  out: { alignSelf: 'flex-end', borderBottomRightRadius: 0 },
  outRun: { borderBottomRightRadius: BL.runCorner },
  inRun: { borderBottomLeftRadius: BL.runCorner },
  grad: { borderRadius: B.radius, borderBottomRightRadius: 0 },
  tail: { position: 'absolute', bottom: 0, width: BL.tailW, height: BL.tailH },
  tailOut: { right: -BL.tailW + 0.5 },
  tailIn: { left: -BL.tailW + 0.5 },
  meta: { flexDirection: 'row', alignItems: 'center', marginTop: B.metaGap },
  metaOut: { alignSelf: 'flex-end' },
  /** outgoing column is end-aligned: short text hugs the right edge, wrapped text stays left-aligned */
  textOut: { alignSelf: 'flex-end', maxWidth: '100%' },
  tick: { marginLeft: B.tickGap },
  dim: { opacity: B.tickDim },
  /** group incoming: indented under the avatar, same right edge as 1:1 bubbles (Figma: x 56–328) */
  indent: { marginLeft: G.indent, maxWidth: B.maxWidth - G.indent + metrics.frame.margin },
  sender: { flexDirection: 'row', alignItems: 'center', height: G.row, marginLeft: metrics.frame.margin },
  senderName: { marginLeft: G.nameGap, maxWidth: B.maxWidth },
  quote: { marginBottom: metrics.quote.gap, alignSelf: 'stretch' },
  /** selected / flashed row tint: full width, bleeding 4 above and below the bubble */
  glow: { position: 'absolute', left: 0, right: 0, top: -4, bottom: -4 },
  hint: { position: 'absolute', left: metrics.frame.margin, top: '50%', marginTop: -S.hint / 2, width: S.hint, height: S.hint, borderRadius: S.hint / 2, alignItems: 'center', justifyContent: 'center', boxShadow: shadows.base },
  mirror: { transform: [{ scaleX: -1 }] },
  originOut: { transformOrigin: 'right bottom' },
  originIn: { transformOrigin: 'left bottom' },
});
