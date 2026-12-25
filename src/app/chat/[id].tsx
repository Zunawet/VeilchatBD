import { FlashList, type FlashListRef, type ListRenderItemInfo } from '@shopify/flash-list';
import { Image } from 'expo-image';
import { Redirect, useLocalSearchParams } from 'expo-router';

import { hasLockMethod, isChatUnlocked } from '@/auth/lock';
import { chatsHome } from '@/wegram/mode';
import * as Clipboard from 'expo-clipboard';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Platform, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown } from 'react-native-reanimated';

import { AttachmentMenu } from '@/components/chat/AttachmentMenu';
import { Bubble } from '@/components/chat/Bubble';
import { Composer } from '@/components/chat/Composer';
import { DatePill } from '@/components/chat/DatePill';
import { MessageMenu, type MenuAction } from '@/components/chat/MessageMenu';
import { ConversationHeader } from '@/components/chat/ConversationHeader';
import { markChatRead, resend, sendText, setTypingTo } from '@/p2p/engine';
import { useStoresHydrated, useReveal } from '@/hooks/useHydrated';
import { useFrameInsets } from '@/hooks/useInsets';
import { useChats } from '@/store/chats';
import { useIdentity } from '@/store/identity';
import type { Message } from '@/store/types';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { Icon } from '@/components/icons/Icon';
import { Gradient } from '@/components/ui/Gradient';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { motion } from '@/theme/motion';
import { bubbleSwatches, radius, shadows } from '@/theme/tokens';
import { metrics } from '@/theme/metrics';
import { COMING_SOON, notice } from '@/utils/notice';
import { formatDayLabel, isNewDay } from '@/utils/format';
import { isQaHarness } from '@/utils/qa';
import { ConnectionPill } from '@/components/ConnectionPill';
import { BubblesSkeleton } from '@/components/motion/Skeleton';
import { ChatWallpaper } from '@/components/chat/ChatWallpaper';

const C = metrics.conversation;
const B = C.bubble;
const EMPTY: Message[] = [];
/** messages rendered per page of history (infinite scroll upwards over local history) */
const PAGE = 50;
/**
 * Keep the reading position when older history is prepended; start at the bottom. No FlashList
 * autoscroll-to-bottom: it fired on any data change (receipts, typing) and pulled readers down while
 * they were scrolling — following new messages is done explicitly below.
 */
const CHAT_PIN = { startRenderingFromBottom: true } as const;

/** Frames: Chats / Conversation (2, 3), Conversation / Attachment. */
export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const insets = useFrameInsets();
  const chat = useChats((s) => s.chats.find((c) => c.id === id));
  const ready = useReveal(`chat:${id}`);
  const hydrated = useStoresHydrated();
  const messages = useChats((s) => s.messages[id] ?? EMPTY);
  const setActive = useChats((s) => s.setActive);
  const me = useIdentity((s) => s.identity?.publicKey);
  const myName = useIdentity((s) => s.identity?.displayName) ?? 'You';
  const deleteMessage = useChats((s) => s.deleteMessage);
  const isGroup = chat?.kind === 'group';
  // default blue = the gradient bubble; other Custom Color Chat swatches are solid
  const outColor = chat?.bubble && chat.bubble !== 'blue' ? bubbleSwatches[chat.bubble] : undefined;
  const [attachOpen, setAttachOpen] = useState(false);
  const [windowSize, setWindowSize] = useState(PAGE * 2);
  const seen = useRef(messages.length);
  // messages newer than this animate in (lazy init keeps render pure)
  const [openedAt] = useState(() => Date.now());
  const list = useRef<FlashListRef<Message>>(null);
  const atBottom = useRef(true);
  const [unseen, setUnseen] = useState(0);
  // ---- modern chat features (not in Figma): reply, long-press menu, quote jump, toast
  const [replyMsg, setReplyMsg] = useState<Message | null>(null);
  const [menu, setMenu] = useState<{ msg: Message; y: number } | null>(null);
  const [flash, setFlash] = useState<{ id: string; n: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const rootRef = useRef<React.ComponentRef<typeof View>>(null);
  const [area, setArea] = useState({ top: 0, h: 0 });
  const mineIds = useMemo(() => new Set(messages.filter((m) => m.from === 'me').map((m) => m.id)), [messages]);
  const canSend = !chat?.left && !chat?.blocked;
  const showDates = !chat?.demo && !isQaHarness();
  const showToast = useCallback((t: string) => {
    setToast(t);
    AccessibilityInfo.announceForAccessibility(t);
    setTimeout(() => setToast((cur) => (cur === t ? null : cur)), motion.toast);
  }, []);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    atBottom.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) < metrics.newMessages.threshold;
    if (atBottom.current) setUnseen(0);
  }, []);
  const jumpToBottom = () => {
    list.current?.scrollToEnd({ animated: true });
    setUnseen(0);
  };

  useEffect(() => {
    setActive(id);
    return () => setActive(null);
  }, [id, setActive]);

  useEffect(() => {
    if (!chat?.demo) markChatRead(id);
  }, [id, messages.length, chat?.demo]);

  // new messages grow the window instead of sliding it (a sliding window shifts the content under the reader)
  const [prevLen, setPrevLen] = useState(messages.length);
  if (messages.length !== prevLen) {
    setPrevLen(messages.length);
    if (prevLen > 0 && messages.length > prevLen) setWindowSize((w) => w + messages.length - prevLen);
  }
  const data = messages.length > windowSize ? messages.slice(messages.length - windowSize) : messages;

  // Screen-reader announcement for newly arrived incoming messages.
  useEffect(() => {
    const added = messages.slice(seen.current);
    const fresh = added.filter((m) => m.from !== 'me');
    seen.current = messages.length;
    // own message → always follow it; incoming → only when already at the bottom (else the "new messages" pill)
    if (added.some((m) => m.from === 'me') || (added.length && atBottom.current)) {
      requestAnimationFrame(() => list.current?.scrollToEnd({ animated: true }));
    }
    const last = fresh[fresh.length - 1];
    if (fresh.length && !atBottom.current) setUnseen((n) => n + fresh.length);
    if (last && chat) AccessibilityInfo.announceForAccessibility(`New message from ${last.senderName ?? chat.name}: ${last.text ?? ''}`);
  }, [messages, chat]);

  const loadOlder = useCallback(() => {
    if (windowSize < messages.length) setWindowSize((w) => w + PAGE);
  }, [windowSize, messages.length]);

  const onRetry = useCallback((msgId: string) => void resend(id, msgId), [id]);
  const onReply = useCallback((m: Message) => {
    setMenu(null);
    setReplyMsg(m);
  }, []);
  const onMenu = useCallback((m: Message, pageY: number) => {
    // pageY is in window coordinates; the menu is laid out in the screen root (web: inside the device frame)
    rootRef.current?.measureInWindow((_x, y) => setMenu({ msg: m, y: pageY ? pageY - y : 0 }));
  }, []);
  const onQuotePress = useCallback(
    (quoted: string) => {
      const all = messages.findIndex((m) => m.id === quoted);
      if (all < 0) {
        showToast('Original message isn’t on this device');
        return;
      }
      // make sure the original is inside the rendered window, then scroll it to the middle and flash it
      const need = messages.length - all;
      if (need > windowSize) setWindowSize(need + PAGE / 2);
      // after the (possibly) grown window renders
      setTimeout(() => {
        const start = Math.max(0, messages.length - Math.max(windowSize, need + PAGE / 2));
        list.current?.scrollToIndex({ index: all - start, animated: true, viewPosition: 0.5 });
        setFlash((f) => ({ id: quoted, n: (f?.n ?? 0) + 1 }));
      }, motion.menu / 3);
    },
    [messages, windowSize, showToast],
  );

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<Message>) => {
      const prev = index > 0 ? data[index - 1] : undefined;
      const spacing = prev ? (prev.from === item.from ? B.gap : B.groupGap) : B.groupGap;
      const newDay = showDates && (!prev || isNewDay(prev.ts, item.ts));
      // a new day restarts the sender run (name + avatar shown again under the separator)
      const showSender = isGroup && item.from !== 'me' && (prev?.from !== item.from || newDay);
      const quoteMine = !!item.replyTo && mineIds.has(item.replyTo.id);
      const next = index < data.length - 1 ? data[index + 1] : undefined;
      // tail on the last bubble of a sender's run (the next one is someone else's or starts a new day)
      const tail = !next || next.from !== item.from || (showDates && isNewDay(item.ts, next.ts));
      return (
        <Bubble
          message={quoteMine && item.replyTo ? { ...item, replyTo: { ...item.replyTo, name: 'You' } } : item}
          mine={item.from === 'me'}
          spacing={spacing}
          onRetry={onRetry}
          animateIn={item.ts > openedAt}
          group={isGroup}
          showSender={showSender}
          outColor={outColor}
          dateLabel={newDay ? formatDayLabel(item.ts) : undefined}
          onReply={canSend ? onReply : undefined}
          onMenu={onMenu}
          onQuotePress={onQuotePress}
          selected={menu?.msg.id === item.id}
          flash={flash?.id === item.id ? flash.n : 0}
          tail={tail}
        />
      );
    },
    [data, onRetry, openedAt, isGroup, outColor, showDates, mineIds, canSend, onReply, onMenu, onQuotePress, menu, flash],
  );

  // cold start straight into a chat (notification / link): wait for storage before deciding it doesn't exist
  if (!chat) return hydrated ? <Redirect href={chatsHome()} /> : <View style={[layoutStyles.fill, { backgroundColor: colors.bg, paddingTop: insets.topShift + C.containerTop }]}><BubblesSkeleton /></View>;
  // Protected Chat: PIN / biometrics once per app session
  if (chat.protected && hasLockMethod() && !isChatUnlocked(chat.id)) return <Redirect href={{ pathname: '/pin', params: { mode: 'chat', id: chat.id } }} />;
  const container = [styles.container, { backgroundColor: colors.chatBg, borderColor: colors.chatLine }];
  const nameOf = (m: Message) => (m.from === 'me' ? myName : (m.senderName ?? chat.name));
  const sendQuote = replyMsg ? { id: replyMsg.id, text: replyMsg.text ?? '', name: nameOf(replyMsg) } : undefined;
  const barQuote = replyMsg && sendQuote ? { ...sendQuote, name: replyMsg.from === 'me' ? 'You' : sendQuote.name } : undefined;
  const menuActions: MenuAction[] = menu
    ? [
        ...(canSend ? [{ key: 'reply', label: 'Reply', icon: 'Bold_Forward' as const, mirror: true, onPress: () => onReply(menu.msg) }] : []),
        ...(menu.msg.text
          ? [
              {
                key: 'copy',
                label: 'Copy',
                icon: 'Outline_Copy' as const,
                onPress: () => {
                  void Clipboard.setStringAsync(menu.msg.text ?? '');
                  setMenu(null);
                  showToast('Message copied');
                },
              },
            ]
          : []),
        ...(menu.msg.from === 'me' && menu.msg.status === 'failed'
          ? [{ key: 'retry', label: 'Retry', icon: 'Outline_DangerCircle' as const, onPress: () => (setMenu(null), onRetry(menu.msg.id)) }]
          : []),
        {
          key: 'delete',
          label: 'Delete for me',
          icon: 'Outline_TrashBinMinimalistic2' as const,
          danger: true,
          onPress: () => {
            deleteMessage(chat.id, menu.msg.id);
            if (replyMsg?.id === menu.msg.id) setReplyMsg(null);
            setMenu(null);
            showToast('Message deleted');
          },
        },
      ]
    : [];

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[layoutStyles.fill, { backgroundColor: colors.bg, paddingTop: insets.topShift }]}>
      <View ref={rootRef} pointerEvents="none" style={StyleSheet.absoluteFill} />
      <ConversationHeader chat={chat} me={me} />
      <View style={container} onLayout={(e) => setArea({ top: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height })}>
        {chat.background ? <Image source={{ uri: chat.background }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityElementsHidden /> : <ChatWallpaper />}
        {ready ? (
        <Animated.View entering={FadeIn.duration(motion.popup)} style={layoutStyles.fill}>
        <FlashList
          ref={list}
          onScroll={onScroll}
          scrollEventThrottle={16}
          data={data}
          keyExtractor={(m) => m.id}
          renderItem={renderItem}
          extraData={data}
          maintainVisibleContentPosition={CHAT_PIN}
          onStartReached={loadOlder}
          onStartReachedThreshold={0.5}
          contentContainerStyle={styles.list}
        />
        </Animated.View>
        ) : (
          <View style={styles.skeleton}>
            <BubblesSkeleton />
          </View>
        )}
        {chat.demo ? null : <ConnectionPill top={0} />}
        {toast ? (
          <Animated.View key={toast} entering={FadeInDown.duration(motion.popup)} exiting={FadeOut.duration(motion.popup)} pointerEvents="none" style={styles.toast}>
            <DatePill label={toast} accessibilityRole="alert" />
          </Animated.View>
        ) : null}
        {unseen > 0 ? (
          <Animated.View entering={FadeInDown.duration(motion.popup)} exiting={FadeOutDown.duration(motion.popup)} style={styles.jumpWrap}>
            <Pressable accessibilityLabel={`${unseen} new message${unseen > 1 ? 's' : ''}. Scroll to bottom`} haptic onPress={jumpToBottom} style={styles.jumpShadow}>
              <Gradient kind="lightBlue" style={styles.jump}>
                <Text variant="12/semiBold" color="onPrimary">{`${unseen} new message${unseen > 1 ? 's' : ''}`}</Text>
                <Icon name="Outline_AltArrowDown" size={metrics.newMessages.icon} color={colors.onPrimary} />
              </Gradient>
            </Pressable>
          </Animated.View>
        ) : null}
      </View>
      {chat.left || chat.blocked ? (
        <View style={[styles.left, { paddingBottom: Math.max(C.composer.bottom, insets.bottom) }]}>
          <Text variant="16/regular" color="textMeta" align="center">
            {chat.blocked ? 'You blocked this contact. Unblock them on the contact information screen to chat.' : 'You can’t send messages to this group because you’re no longer a member.'}
          </Text>
        </View>
      ) : (
      <View style={{ paddingBottom: Math.max(C.composer.bottom, insets.bottom) }}>
        <Composer
          replyTo={barQuote}
          onCancelReply={() => setReplyMsg(null)}
          onSend={(t) => {
            void sendText(chat.id, t, sendQuote);
            setReplyMsg(null);
          }}
          onAttach={() => setAttachOpen(true)}
          onTyping={(on) => setTypingTo(chat.id, on)}
        />
      </View>
      )}
      {menu ? (
        <MessageMenu
          actions={menuActions}
          anchorY={menu.y || area.top + area.h / 2}
          areaTop={area.top}
          areaH={area.h}
          side={menu.msg.from === 'me' ? 'right' : 'left'}
          indent={isGroup && menu.msg.from !== 'me' ? metrics.conversation.group.indent - metrics.frame.margin : 0}
          onDismiss={() => setMenu(null)}
        />
      ) : null}
      {attachOpen ? <AttachmentMenu lift={Math.max(C.composer.bottom, insets.bottom) - C.composer.bottom} onDismiss={() => setAttachOpen(false)} onPick={() => {
            setAttachOpen(false);
            notice(...COMING_SOON.media);
          }} /> : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    marginTop: C.containerTop - C.contactTop - metrics.buttonMd.size,
    borderTopWidth: C.lineWidth,
    borderBottomWidth: C.lineWidth,
  },
  list: { paddingBottom: C.listPadBottom - C.lineWidth },
  skeleton: { flex: 1, justifyContent: 'flex-end', paddingBottom: C.listPadBottom, overflow: 'hidden' },
  left: { paddingTop: C.composer.top, paddingHorizontal: metrics.frame.margin },
  toast: { position: 'absolute', left: 0, right: 0, bottom: metrics.newMessages.bottom },
  jumpWrap: { position: 'absolute', left: 0, right: 0, bottom: metrics.newMessages.bottom, alignItems: 'center' },
  jumpShadow: { borderRadius: radius.full, boxShadow: shadows.base },
  jump: { height: metrics.newMessages.height, paddingHorizontal: metrics.newMessages.padX, borderRadius: radius.full, flexDirection: 'row', alignItems: 'center', gap: metrics.newMessages.gap, overflow: 'hidden' },
});
