/**
 * Veilgram conversation (Figma "Telegram Chat"): nav bar with name + presence and avatar, doodle
 * wallpaper, Telegram bubbles, date pills, long-press menu (Reply · Copy · Save · Retry · Delete),
 * scroll-to-bottom button, Telegram input bar. "saved" = Saved Messages (local notes to self).
 */
import { FlashList, type FlashListRef, type ListRenderItemInfo } from '@shopify/flash-list';
import * as Clipboard from 'expo-clipboard';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Platform, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown, ZoomIn } from 'react-native-reanimated';

import { hasLockMethod, isChatUnlocked } from '@/auth/lock';
import { useStoresHydrated } from '@/hooks/useHydrated';
import { markChatRead, resend, sendText, setTypingTo } from '@/p2p/engine';
import { useChats } from '@/store/chats';
import { useIdentity } from '@/store/identity';
import type { Message } from '@/store/types';
import { COMING_SOON, notice } from '@/utils/notice';
import { WgBubble, type BubbleItem } from '@/wegram/Bubble';
import { WgComposer } from '@/wegram/Composer';
import { dayLabel, sameDay } from '@/wegram/format';
import { usePresence } from '@/utils/presence';
import { WgIcon, type WgIconName } from '@/wegram/Icon';
import { fadeStagger, POP_IN, TypingLabel } from '@/wegram/motion';
import { SAVED_ID, useWegram } from '@/wegram/store';
import { F, TEXT_SIZES, useWg } from '@/wegram/theme';
import { HAIR, NavBar, Tap, WgAvatar } from '@/wegram/ui';
import { WgWallpaper } from '@/wegram/Wallpaper';
import { Bump, Rise } from '@/motion/kit';

const EMPTY: Message[] = [];
const PAGE = 60;
const CHAT_PIN = { startRenderingFromBottom: true } as const;

type MenuItem = { key: string; label: string; icon: WgIconName; danger?: boolean; run: () => void };

export default function WegramConversation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useWg();
  const isSaved = id === SAVED_ID;
  const chat = useChats((s) => s.chats.find((ch) => ch.id === id));
  const presence = usePresence(chat);
  const messages = useChats((s) => s.messages[id] ?? EMPTY);
  const saved = useWegram((s) => s.saved);
  const addSaved = useWegram((s) => s.addSaved);
  const removeSaved = useWegram((s) => s.removeSaved);
  const textSize = useWegram((s) => TEXT_SIZES[s.textSize] ?? 17);
  const setActive = useChats((s) => s.setActive);
  const deleteMessage = useChats((s) => s.deleteMessage);
  const otherUnread = useChats((s) => s.chats.reduce((n, ch) => (ch.id !== id && !ch.muted ? n + ch.unread : n), 0));
  const myName = useIdentity((s) => s.identity?.displayName) ?? 'You';
  const hydrated = useStoresHydrated();
  const isGroup = chat?.kind === 'group';
  const [openedAt] = useState(() => Date.now());
  const [windowSize, setWindowSize] = useState(PAGE * 2);
  const [reply, setReply] = useState<BubbleItem | null>(null);
  const [menu, setMenu] = useState<{ m: BubbleItem; y: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ id: string; n: number } | null>(null);
  const [unseen, setUnseen] = useState(0);
  const [showDown, setShowDown] = useState(false);
  const list = useRef<FlashListRef<BubbleItem>>(null);
  const atBottom = useRef(true);
  const seen = useRef(0);
  /** until this time, content growth (new bubble measured / animating in) keeps the list pinned to the end */
  const follow = useRef(0);

  const items: BubbleItem[] = useMemo(() => {
    if (isSaved) return saved.map((s) => ({ id: s.id, text: s.text, ts: s.ts, mine: true, from: 'me', forwardedFrom: s.forwardedFrom }));
    return messages.map((m) => ({ id: m.id, text: m.text ?? '', ts: m.ts, mine: m.from === 'me', status: m.status, from: m.from, senderName: m.senderName, replyTo: m.replyTo, ...(m.call ? { call: m.call, chatId: m.chatId } : {}) }));
  }, [isSaved, saved, messages]);
  const data = items.length > windowSize ? items.slice(items.length - windowSize) : items;

  const showToast = useCallback((t: string) => {
    setToast(t);
    AccessibilityInfo.announceForAccessibility(t);
    setTimeout(() => setToast((cur) => (cur === t ? null : cur)), 1800);
  }, []);

  useEffect(() => {
    if (isSaved) return;
    setActive(id);
    return () => setActive(null);
  }, [id, isSaved, setActive]);
  useEffect(() => {
    if (!isSaved && chat && !chat.demo) {
      markChatRead(id);
      useWegram.getState().setMarkedUnread(id, false);
    }
  }, [id, isSaved, messages.length, chat]);

  /** scroll to the newest message (web: FlashList's estimate can stop short, so also scroll the DOM node) */
  const toEnd = useCallback(() => {
    const l = list.current;
    if (!l) return;
    l.scrollToEnd({ animated: true });
    if (Platform.OS === 'web') {
      const node = l.getScrollableNode() as { scrollTo?: (o: { top: number; behavior: string }) => void; scrollHeight?: number } | null;
      setTimeout(() => node?.scrollTo?.({ top: node.scrollHeight ?? 1e6, behavior: 'smooth' }), 30);
    }
  }, []);
  // follow own messages always, incoming ones only when at the bottom
  useEffect(() => {
    const added = items.slice(seen.current);
    seen.current = items.length;
    if (!added.length) return;
    if (added.some((m) => m.mine) || atBottom.current) {
      follow.current = Date.now() + 900;
      requestAnimationFrame(toEnd);
      // again once the new cell is measured (date pill / multi-line text change its height)
      for (const ms of [140, 420]) setTimeout(() => Date.now() < follow.current && toEnd(), ms);
    } else setUnseen((n) => n + added.filter((m) => !m.mine).length);
  }, [items, toEnd]);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const dist = contentSize.height - (contentOffset.y + layoutMeasurement.height);
    atBottom.current = dist < 80 || Date.now() < follow.current;
    setShowDown(dist > 300);
    if (atBottom.current) setUnseen(0);
  }, []);

  const onContentSize = useCallback(() => {
    if (Date.now() < follow.current) toEnd();
  }, [toEnd]);
  const onLongPress = useCallback((m: BubbleItem, y: number) => setMenu({ m, y }), []);
  const onSwipeReply = useCallback((m: BubbleItem) => setReply(m), []);
  const onRetry = useCallback((mid: string) => void resend(id, mid), [id]);
  const onQuotePress = useCallback(
    (qid: string) => {
      const idx = items.findIndex((m) => m.id === qid);
      if (idx < 0) return showToast('Original message isn’t on this device');
      const need = items.length - idx;
      if (need > windowSize) setWindowSize(need + PAGE / 2);
      setTimeout(() => {
        const start = Math.max(0, items.length - Math.max(windowSize, need + PAGE / 2));
        list.current?.scrollToIndex({ index: idx - start, animated: true, viewPosition: 0.5 });
        setFlash((f) => ({ id: qid, n: (f?.n ?? 0) + 1 }));
      }, 80);
    },
    [items, windowSize, showToast],
  );

  const replyable = !isSaved && !!chat && !chat.left && !chat.blocked;
  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<BubbleItem>) => {
      const prev = index > 0 ? data[index - 1] : undefined;
      const next = index < data.length - 1 ? data[index + 1] : undefined;
      const newDay = !prev || !sameDay(prev.ts, item.ts);
      const first = newDay || prev?.from !== item.from;
      const last = !next || next.from !== item.from || !sameDay(item.ts, next.ts);
      return (
        <View>
          {newDay ? (
            <View style={styles.dayWrap}>
              <View style={[styles.day, { backgroundColor: c.datePill }]}>
                <Text style={[styles.dayText, { color: c.datePillText }]}>{dayLabel(item.ts)}</Text>
              </View>
            </View>
          ) : null}
          <WgBubble
            m={item}
            first={first}
            last={last}
            group={!!isGroup}
            fontSize={textSize}
            showTicks={!isSaved}
            animateIn={item.ts > openedAt}
            flash={flash?.id === item.id ? flash.n : 0}
            selected={menu?.m.id === item.id}
            onLongPress={onLongPress}
            onQuotePress={onQuotePress}
            onRetry={onRetry}
            onReply={replyable ? onSwipeReply : undefined}
          />
        </View>
      );
    },
    [data, c, isGroup, textSize, isSaved, openedAt, flash, menu, onLongPress, onQuotePress, onRetry, onSwipeReply, replyable],
  );

  if (!isSaved && !chat) return hydrated ? <Redirect href="/wegram/chats" /> : <View style={{ flex: 1, backgroundColor: c.bg }} />;
  if (chat?.protected && hasLockMethod() && !isChatUnlocked(chat.id)) return <Redirect href={{ pathname: '/pin', params: { mode: 'chat', id: chat.id } }} />;

  const title = isSaved ? 'Saved Messages' : chat!.name;
  const status = isSaved ? '' : presence.text;
  const canSend = isSaved || (!chat!.left && !chat!.blocked);
  const nameOf = (m: BubbleItem) => (m.mine ? myName : (m.senderName ?? chat?.name ?? ''));

  const menuItems: MenuItem[] = menu
    ? [
        ...(canSend && !isSaved ? [{ key: 'reply', label: 'Reply', icon: 'reply' as const, run: () => setReply(menu.m) }] : []),
        { key: 'copy', label: 'Copy', icon: 'copy', run: () => void Clipboard.setStringAsync(menu.m.text).then(() => showToast('Copied to clipboard')) },
        ...(!isSaved ? [{ key: 'save', label: 'Save to Saved Messages', icon: 'bookmark' as const, run: () => (addSaved(menu.m.text, nameOf(menu.m)), showToast('Saved to Saved Messages')) }] : []),
        ...(menu.m.mine && menu.m.status === 'failed' ? [{ key: 'retry', label: 'Retry', icon: 'swap' as const, run: () => onRetry(menu.m.id) }] : []),
        {
          key: 'delete',
          label: isSaved ? 'Delete' : 'Delete for Me',
          icon: 'trash',
          danger: true,
          run: () => {
            if (isSaved) removeSaved(menu.m.id);
            else deleteMessage(id, menu.m.id);
            if (reply?.id === menu.m.id) setReply(null);
            showToast('Message deleted');
          },
        },
      ]
    : [];

  const header = (
    <Tap accessibilityLabel={`${title}${status ? `, ${status}` : ''}. Open info`} onPress={() => !isSaved && router.push({ pathname: '/wg/info/[id]', params: { id } })} style={styles.headCenter}>
      <Rise dy={6} duration={280}>
        <Text numberOfLines={1} style={[styles.headTitle, { color: c.text }]}>{title}</Text>
      </Rise>
      {chat?.typing && !isSaved ? (
        <Animated.View key="typing" entering={FadeIn.duration(160)}>
          <TypingLabel color={c.accent} label={isGroup ? 'someone is typing' : 'typing'} textStyle={styles.headStatus} dot={3.5} />
        </Animated.View>
      ) : status ? (
        <Animated.Text key={status} entering={FadeIn.duration(200)} numberOfLines={1} style={[styles.headStatus, { color: presence.online ? c.accent : c.textSecondary }]}>{status}</Animated.Text>
      ) : null}
    </Tap>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.fill, { backgroundColor: c.bg }]}>
      <NavBar
        left={{ icon: 'back', label: otherUnread ? String(otherUnread) : 'Chats', a11y: 'Back to chats', onPress: () => (router.canGoBack() ? router.back() : router.replace('/wegram/chats')) }}
        center={header}
        right={
          <Tap accessibilityLabel={isSaved ? 'Saved Messages' : `${title} info`} onPress={() => !isSaved && router.push({ pathname: '/wg/info/[id]', params: { id } })} style={styles.headAvatar}>
            <Rise from={0.7} dy={0} duration={300}>
              <WgAvatar id={id} name={title} size={37} avatar={chat?.avatar} saved={isSaved} group={isGroup} online={!isSaved && !isGroup ? presence.online : undefined} />
            </Rise>
          </Tap>
        }
      />
      <View style={styles.fill}>
        <WgWallpaper dark={c.scheme === 'dark'} />
        <Animated.View entering={FadeIn.duration(180)} style={styles.fill}>
          <FlashList
            ref={list}
            data={data}
            keyExtractor={(m) => m.id}
            renderItem={renderItem}
            extraData={data}
            onScroll={onScroll}
            onContentSizeChange={onContentSize}
            scrollEventThrottle={16}
            maintainVisibleContentPosition={CHAT_PIN}
            onStartReached={() => windowSize < items.length && setWindowSize((w) => w + PAGE)}
            onStartReachedThreshold={0.5}
            contentContainerStyle={styles.list}
          />
        </Animated.View>
        {!items.length ? (
          <View style={styles.emptyWrap} pointerEvents="none">
            <Animated.View entering={ZoomIn.duration(220)} style={[styles.emptyCard, { backgroundColor: c.datePill }]}>
              {isSaved ? (
                <>
                  <WgIcon name="bookmark" size={40} color="#FFFFFF" />
                  <Text style={styles.emptyTitle}>Your Cloud Storage</Text>
                  <Text style={styles.emptyText}>{'• Save messages from any chat\n• Keep notes, links and ideas\n• Long-press a message → Save'}</Text>
                </>
              ) : (
                <>
                  <Text style={styles.emptyTitle}>No messages here yet…</Text>
                  <Text style={styles.emptyText}>Send a message to start the conversation. 👋</Text>
                </>
              )}
            </Animated.View>
          </View>
        ) : null}
        {toast ? (
          <Animated.View key={toast} entering={FadeInDown.duration(160)} exiting={FadeOut.duration(140)} pointerEvents="none" style={styles.toastWrap}>
            <View style={[styles.toast]}>
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          </Animated.View>
        ) : null}
        {showDown || unseen ? (
          <Animated.View entering={FadeInDown.duration(160)} exiting={FadeOutDown.duration(140)} style={styles.downWrap}>
            <Tap accessibilityLabel={unseen ? `${unseen} new messages. Scroll to bottom` : 'Scroll to bottom'} onPress={() => (toEnd(), setUnseen(0))} style={[styles.down, { backgroundColor: c.scheme === 'dark' ? '#1C1C1D' : '#FFFFFF' }]}>
              <WgIcon name="chevronDown" size={24} color={c.textSecondary} />
            </Tap>
            {unseen ? (
              <Bump value={unseen} to={1.25} style={styles.downBadgePos}>
                <View style={[styles.downBadge, { backgroundColor: c.accent }]}>
                  <Text style={styles.downBadgeText}>{unseen}</Text>
                </View>
              </Bump>
            ) : null}
          </Animated.View>
        ) : null}
      </View>
      {canSend ? (
        <WgComposer
          replyTo={reply ? { name: reply.mine ? 'You' : nameOf(reply), text: reply.text } : undefined}
          onCancelReply={() => setReply(null)}
          onSend={(t) => {
            if (isSaved) addSaved(t);
            else void sendText(id, t, reply ? { id: reply.id, text: reply.text, name: nameOf(reply) } : undefined);
            setReply(null);
          }}
          onTyping={isSaved ? undefined : (on) => setTypingTo(id, on)}
          onAttach={() => notice(...COMING_SOON.media)}
          onVoice={() => notice(...COMING_SOON.media)}
        />
      ) : (
        <View style={[styles.blocked, { backgroundColor: c.inputBar, borderTopColor: c.barBorder }]}>
          {chat?.blocked ? (
            <Tap accessibilityLabel="Unblock" onPress={() => useChats.getState().patchChat(id, { blocked: false })}>
              <Text style={[styles.blockedText, { color: c.accent }]}>Unblock</Text>
            </Tap>
          ) : (
            <Text style={[styles.blockedText, { color: c.textSecondary }]}>You are no longer a member of this group</Text>
          )}
        </View>
      )}
      {menu ? (
        <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(120)} style={[StyleSheet.absoluteFill, styles.menuRoot, { backgroundColor: c.scheme === 'dark' ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.25)' }]}>
          <Tap accessibilityLabel="Close menu" onPress={() => setMenu(null)} style={StyleSheet.absoluteFill}>
            <View />
          </Tap>
          <Animated.View entering={POP_IN} style={[styles.menu, { backgroundColor: c.menuBg, top: Math.max(110, Math.min((menu.y || 360) - 40, 520)) }, menu.m.mine ? styles.menuRight : styles.menuLeft]} accessibilityRole="menu">
            {menuItems.map((it, i) => (
              <Animated.View key={it.key} entering={fadeStagger(i, 60)}>
              <Tap
                accessibilityRole="menuitem"
                accessibilityLabel={it.label}
                highlight={c.cellPressed}
                onPress={() => {
                  setMenu(null);
                  it.run();
                }}
                style={[styles.menuItem, i < menuItems.length - 1 ? { borderBottomColor: c.menuSep, borderBottomWidth: HAIR } : null]}>
                <Text style={[styles.menuText, { color: it.danger ? c.red : c.text }]}>{it.label}</Text>
                <WgIcon name={it.icon} size={21} color={it.danger ? c.red : c.text} />
              </Tap>
              </Animated.View>
            ))}
          </Animated.View>
        </Animated.View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { paddingTop: 8, paddingBottom: 8 },
  headCenter: { alignItems: 'center', maxWidth: 220 },
  headTitle: { fontFamily: F.semi, fontSize: 17, lineHeight: 21 },
  headStatus: { fontFamily: F.regular, fontSize: 13, lineHeight: 16 },
  headAvatar: { paddingHorizontal: 4 },
  dayWrap: { alignItems: 'center', marginVertical: 8 },
  day: { borderRadius: 11, paddingHorizontal: 9, paddingVertical: 2 },
  dayText: { fontFamily: F.medium, fontSize: 14, lineHeight: 19 },
  emptyWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  emptyCard: { borderRadius: 18, paddingHorizontal: 22, paddingVertical: 16, alignItems: 'center', gap: 6, maxWidth: 260 },
  emptyTitle: { color: '#FFFFFF', fontFamily: F.semi, fontSize: 16, textAlign: 'center' },
  emptyText: { color: '#FFFFFF', fontFamily: F.regular, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  toastWrap: { position: 'absolute', left: 0, right: 0, top: 12, alignItems: 'center' },
  toast: { backgroundColor: 'rgba(0,0,0,0.72)', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 },
  toastText: { color: '#FFFFFF', fontFamily: F.medium, fontSize: 14 },
  downWrap: { position: 'absolute', right: 10, bottom: 12 },
  down: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 1px 6px rgba(0,0,0,0.2)' },
  downBadgePos: { position: 'absolute', top: -8, alignSelf: 'center' },
  downBadge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  downBadgeText: { color: '#FFFFFF', fontFamily: F.medium, fontSize: 12 },
  blocked: { borderTopWidth: HAIR, paddingVertical: 14, paddingBottom: 22, alignItems: 'center' },
  blockedText: { fontFamily: F.regular, fontSize: 16 },
  menuRoot: { zIndex: 50 },
  menu: { position: 'absolute', width: 268, borderRadius: 13, overflow: 'hidden', boxShadow: '0px 8px 30px rgba(0,0,0,0.25)' },
  menuRight: { right: 14 },
  menuLeft: { left: 14 },
  menuItem: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  menuText: { fontFamily: F.regular, fontSize: 17 },
});
