/** Figma "Telegram Chat" input bar: paperclip · rounded "Message" field with sticker glyph · mic ↔ send. */
import { useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View, type TextInputKeyPressEvent } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown, ZoomIn, ZoomOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WgIcon } from '@/wegram/Icon';
import { SEND_IN } from '@/wegram/motion';
import { F, useWg } from '@/wegram/theme';
import { HAIR, Tap } from '@/wegram/ui';

const TYPING_IDLE_MS = 3000;
const EMOJI = ['😀', '😂', '😍', '👍', '🙏', '🔥', '🎉', '❤️', '😎', '😢', '😮', '👋'];

export function WgComposer({ onSend, onTyping, onAttach, onVoice, replyTo, onCancelReply }: { onSend: (t: string) => void; onTyping?: (on: boolean) => void; onAttach: () => void; onVoice: () => void; replyTo?: { name: string; text: string }; onCancelReply: () => void }) {
  const c = useWg();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [emoji, setEmoji] = useState(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingOn = useRef(false);

  const setTyping = (on: boolean) => {
    if (typingOn.current !== on) {
      typingOn.current = on;
      onTyping?.(on);
    }
  };
  const change = (v: string) => {
    setText(v);
    if (!onTyping) return;
    if (v.trim()) {
      setTyping(true);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTyping(false), TYPING_IDLE_MS);
    } else setTyping(false);
  };
  const send = () => {
    const t = text.trim();
    if (!t) return;
    onSend(t);
    setText('');
    setTyping(false);
  };
  const has = text.trim().length > 0;
  // web / hardware keyboards: Enter sends, Shift+Enter inserts a newline
  const onKeyPress = (e: TextInputKeyPressEvent) => {
    const ne = e.nativeEvent as TextInputKeyPressEvent['nativeEvent'] & { shiftKey?: boolean };
    if (ne.key === 'Enter' && !ne.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <View style={[styles.wrap, { backgroundColor: c.inputBar, borderTopColor: c.barBorder, paddingBottom: Math.max(insets.bottom, 6) }]}>
      {replyTo ? (
        <Animated.View entering={FadeInDown.duration(160)} exiting={FadeOutDown.duration(120)} style={styles.reply}>
          <WgIcon name="reply" size={22} color={c.accent} />
          <View style={[styles.replyBar, { backgroundColor: c.accent }]} />
          <View style={styles.replyText}>
            <Text numberOfLines={1} style={[styles.replyName, { color: c.accent }]}>Reply to {replyTo.name}</Text>
            <Text numberOfLines={1} style={[styles.replyBody, { color: c.text }]}>{replyTo.text}</Text>
          </View>
          <Tap accessibilityLabel="Cancel reply" onPress={onCancelReply} hitSlop={10}>
            <WgIcon name="close" size={20} color={c.textSecondary} />
          </Tap>
        </Animated.View>
      ) : null}
      {emoji ? (
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(120)} style={styles.emojiRow}>
          {EMOJI.map((e) => (
            <Tap key={e} accessibilityLabel={`Insert ${e}`} onPress={() => change(text + e)} style={styles.emoji}>
              <Text style={styles.emojiText}>{e}</Text>
            </Tap>
          ))}
        </Animated.View>
      ) : null}
      <View style={styles.bar}>
        <Tap accessibilityLabel="Attach" onPress={onAttach} hitSlop={6} style={styles.side}>
          <WgIcon name="paperclip" size={27} color={c.textSecondary} width={1.7} />
        </Tap>
        <View style={[styles.field, { backgroundColor: c.inputField, borderColor: c.inputBorder }]}>
          <TextInput
            value={text}
            onChangeText={change}
            placeholder="Message"
            placeholderTextColor={c.textSecondary}
            multiline
            submitBehavior="newline"
            onKeyPress={Platform.OS === 'web' ? onKeyPress : undefined}
            accessibilityLabel="Message"
            style={[styles.input, { color: c.text }]}
            onFocus={() => setEmoji(false)}
          />
          <Tap accessibilityLabel={emoji ? 'Hide emoji' : 'Emoji'} onPress={() => setEmoji((v) => !v)} hitSlop={6} style={styles.sticker}>
            <WgIcon name={emoji ? 'close' : 'smile'} size={24} color={emoji ? c.accent : c.textSecondary} width={1.6} />
          </Tap>
        </View>
        <View style={styles.side}>
          {has ? (
            <Animated.View key="send" entering={SEND_IN} exiting={ZoomOut.duration(100)}>
              <Tap accessibilityLabel="Send" onPress={send} style={[styles.send, { backgroundColor: c.accent }]} testID="wg-send">
                <WgIcon name="sendArrow" size={22} color="#FFFFFF" />
              </Tap>
            </Animated.View>
          ) : (
            <Animated.View key="mic" entering={ZoomIn.duration(140)} exiting={ZoomOut.duration(100)}>
              <Tap accessibilityLabel="Record voice message" onPress={onVoice} hitSlop={6}>
                <WgIcon name="mic" size={27} color={c.textSecondary} width={1.7} />
              </Tap>
            </Animated.View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderTopWidth: HAIR, paddingTop: 6 },
  reply: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 6, gap: 8 },
  replyBar: { width: 2, alignSelf: 'stretch', borderRadius: 1 },
  replyText: { flex: 1 },
  replyName: { fontFamily: F.semi, fontSize: 14, lineHeight: 18 },
  replyBody: { fontFamily: F.regular, fontSize: 14, lineHeight: 18 },
  emojiRow: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 8, paddingBottom: 6 },
  emoji: { width: '16.66%', height: 44, alignItems: 'center', justifyContent: 'center' },
  emojiText: { fontSize: 28 },
  bar: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 4 },
  side: { width: 44, height: 36, alignItems: 'center', justifyContent: 'center' },
  field: { flex: 1, minHeight: 36, borderRadius: 18, borderWidth: HAIR, flexDirection: 'row', alignItems: 'flex-end', paddingLeft: 12 },
  input: { flex: 1, fontFamily: F.regular, fontSize: 17, maxHeight: 120, paddingTop: 7, paddingBottom: 7, minHeight: 36 },
  sticker: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  send: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
