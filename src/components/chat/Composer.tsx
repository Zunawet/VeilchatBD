import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputInstance, type TextInputKeyPressEvent } from 'react-native';

import { Icon } from '@/components/icons/Icon';
import { IconButtonMd } from '@/components/ui/Buttons';
import { Gradient } from '@/components/ui/Gradient';
import { Pressable } from '@/components/ui/Pressable';
import { motion, springs } from '@/theme/motion';
import Animated, { Easing, FadeInDown, FadeOutDown, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { ReplyQuote } from '@/components/chat/ReplyQuote';
import type { Message } from '@/store/types';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { palette, radius, shadows, states, typography } from '@/theme/tokens';

const K = metrics.conversation.composer;
const LINE = typography['16/regular'].lineHeight;
const SEND_POP = 1.12;
/** desktop browser (mouse/trackpad): focus the box when a chat opens, like WhatsApp Web; never on touch (it would pop the keyboard) */
const DESKTOP_WEB = Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;

/** "Chat Box" — plus (attachments), auto-growing "Input Message", gradient send button. */
/** `replyTo`: quoted message shown above the box (not in Figma), cleared with the close button or on send. */
export function Composer({
  onSend,
  onAttach,
  onTyping,
  replyTo,
  onCancelReply,
}: {
  onSend: (text: string) => void;
  onAttach: () => void;
  onTyping?: (typing: boolean) => void;
  replyTo?: Message['replyTo'];
  onCancelReply?: () => void;
}) {
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const input = useRef<TextInputInstance>(null);
  // starting a reply puts the cursor in the box
  const replyId = replyTo?.id;
  useEffect(() => {
    if (replyId) input.current?.focus();
  }, [replyId]);
  useEffect(() => {
    if (!DESKTOP_WEB) return;
    // after the screen's enter transition (autoFocus during it gets dropped)
    const t = setTimeout(() => input.current?.focus(), motion.screen);
    return () => clearTimeout(t);
  }, []);
  const [contentH, setContentH] = useState(LINE);
  const canSend = text.trim().length > 0;
  // send button pops when it becomes active (first character typed)
  const pop = useSharedValue(1);
  useEffect(() => {
    if (canSend) pop.set(withSequence(withSpring(SEND_POP, springs.press), withSpring(1, springs.pop)));
  }, [canSend, pop]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const fly = useSharedValue(0);
  const planeStyle = useAnimatedStyle(() => {
    // 0 → rest, 1 → flown out to the top-right, -1 → just re-entering from the bottom-left
    const d = fly.value * motion.sendFly;
    return { transform: [{ translateX: d }, { translateY: -d }, { scale: 1 - Math.abs(fly.value) * 0.4 }], opacity: 1 - Math.abs(fly.value) };
  });

  const send = () => {
    if (!canSend) return;
    fly.set(withSequence(withTiming(1, { duration: motion.sendOut, easing: Easing.in(Easing.cubic) }), withTiming(-1, { duration: 0 }), withSpring(0, springs.pop)));
    onSend(text.trim());
    setText('');
    setContentH(LINE);
    onTyping?.(false);
    // keep typing after tapping Send (the button would otherwise take focus and keystrokes go nowhere)
    input.current?.focus();
  };

  // Web/hardware keyboards: Enter sends, Shift+Enter inserts a newline.
  const onKeyPress = (e: TextInputKeyPressEvent) => {
    const ne = e.nativeEvent as TextInputKeyPressEvent['nativeEvent'] & { shiftKey?: boolean };
    if (ne.key === 'Enter' && !ne.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const inputH = Math.min(Math.max(contentH, LINE), LINE * K.maxLines);

  return (
    <>
    {replyTo ? (
      <Animated.View key={replyTo.id} entering={FadeInDown.duration(motion.menu)} exiting={FadeOutDown.duration(motion.menu)} style={styles.reply}>
        <View style={styles.replyQuote}>
          <ReplyQuote quote={replyTo} tone="bar" />
        </View>
        <Pressable accessibilityLabel="Cancel reply" feedback="button" hitSlop={8} onPress={onCancelReply} style={styles.replyClose}>
          <Icon name="Bold_CloseCircle" size={metrics.replyBar.close} color={colors.textMeta} />
        </Pressable>
      </Animated.View>
    ) : null}
    <View style={styles.box}>
      <IconButtonMd icon="Custom_PlusThin" label="Attach" shadow={false} original onPress={onAttach} />
      <View style={[styles.input, { backgroundColor: colors.composerBg }]}>
        <TextInput
          ref={input}
          value={text}
          onChangeText={(v) => {
            setText(v);
            onTyping?.(v.length > 0);
          }}
          multiline
          placeholder="Type a message ..."
          placeholderTextColor={colors.composerPlaceholder}
          accessibilityLabel="Message"
          onKeyPress={Platform.OS === 'web' ? onKeyPress : undefined}
          submitBehavior="newline"
          onContentSizeChange={(e) => setContentH(e.nativeEvent.contentSize.height)}
          style={[
            typography['16/regular'],
            styles.field,
            { height: inputH, color: colors.textPrimary },
            text ? null : { opacity: states.placeholderOpacity },
          ]}
        />
      </View>
      <Pressable accessibilityLabel="Send message" accessibilityState={{ disabled: !canSend }} haptic onPress={send} style={styles.sendWrap}>
        <Animated.View style={popStyle}>
        <Gradient kind="lightBlue" style={styles.send}>
          <Animated.View style={planeStyle}>
            <Icon name="Bold_Plain3" size={metrics.buttonMd.icon} color={palette.white} />
          </Animated.View>
        </Gradient>
        </Animated.View>
      </Pressable>
    </View>
    </>
  );
}

const styles = StyleSheet.create({
  /** reply bar: aligned with the input box (after the 42 plus + 12 gap), close button over the send button */
  reply: { flexDirection: 'row', alignItems: 'center', marginTop: metrics.replyBar.gap, marginHorizontal: metrics.frame.margin, marginBottom: -K.top + metrics.replyBar.gap },
  replyQuote: { flex: 1, marginLeft: metrics.buttonMd.size + K.gap, marginRight: K.gap },
  replyClose: { width: metrics.buttonMd.size, alignItems: 'center' },
  box: {
    marginTop: K.top,
    marginHorizontal: metrics.frame.margin,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minHeight: K.height,
    marginHorizontal: K.gap,
    borderRadius: K.radius,
    paddingHorizontal: K.padX,
    paddingVertical: K.padY2,
    justifyContent: 'center',
  },
  field: { padding: 0, outlineWidth: 0, textAlignVertical: 'center' },
  sendWrap: { borderRadius: radius.full, boxShadow: shadows.base },
  send: { width: metrics.buttonMd.size, height: metrics.buttonMd.size, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
