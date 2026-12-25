/** Chats tab + Archived Chats: Telegram list with folders, swipe actions, long-press peek and Edit mode. */
import { FlashList } from '@shopify/flash-list';
import { WgElsewhereRow } from '@/components/accounts/ElsewhereBanner';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { useChatsHydrated } from '@/hooks/useHydrated';
import { useConnection } from '@/hooks/useConnection';
import { markChatRead } from '@/p2p/engine';
import { useChats } from '@/store/chats';
import { confirmAction } from '@/utils/notice';
import { ChatMenu } from '@/wegram/ChatMenu';
import { WgChatRow, ROW_H, type RowAction, type RowModel } from '@/wegram/ChatRow';
import { WgIcon } from '@/wegram/Icon';
import { useSlider } from '@/wegram/motion';
import { useWegram } from '@/wegram/store';
import { F, useWg } from '@/wegram/theme';
import { EmptyState, HAIR, NavBar, PillButton, Screen, SearchField, Tap } from '@/wegram/ui';
import { useChatModels, useRowActions, type Folder } from '@/wegram/useChatList';
import { Rise } from '@/motion/kit';

const FOLDERS: { key: Folder; label: string }[] = [
  { key: 'all', label: 'All Chats' },
  { key: 'personal', label: 'Personal' },
  { key: 'groups', label: 'Groups' },
  { key: 'unread', label: 'Unread' },
];

export function openChat(id: string) {
  router.push({ pathname: '/wg/chat/[id]', params: { id } });
}

function ArchivedRow({ names, unread }: { names: string; unread: number }) {
  const c = useWg();
  return (
    <Tap accessibilityLabel={`Archived Chats${unread ? `, ${unread} unread` : ''}`} onPress={() => router.push('/wg/archived')} highlight={c.cellPressed} style={styles.archRow} testID="wg-archived">
      <View style={[styles.archAvatar, { backgroundColor: c.scheme === 'dark' ? '#3A3A3C' : '#B8B8BD' }]}>
        <WgIcon name="archive" size={30} color="#FFFFFF" width={1.6} />
      </View>
      <View style={styles.archBody}>
        <Text style={[styles.archTitle, { color: c.text }]}>Archived Chats</Text>
        <Text numberOfLines={1} style={[styles.archNames, { color: c.textSecondary }]}>{names}</Text>
        <View style={[styles.archSep, { backgroundColor: c.sep }]} />
      </View>
      {unread ? (
        <View style={[styles.archBadge, { backgroundColor: c.badgeMuted }]}>
          <Text style={styles.archBadgeText}>{unread}</Text>
        </View>
      ) : null}
    </Tap>
  );
}

export function ChatList({ archived }: { archived: boolean }) {
  const c = useWg();
  const hydrated = useChatsHydrated();
  const connection = useConnection();
  const folder = useWegram((s) => s.folder);
  const setFolder = useWegram((s) => s.setFolder);
  const [query, setQuery] = useState('');
  const rows = useChatModels({ archived, folder: archived ? 'all' : folder, query });
  const archivedRows = useChatModels({ archived: true });
  const onAction = useRowActions();
  const [menu, setMenu] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const removeChat = useChats((s) => s.removeChat);
  const totalChats = useChats((s) => s.chats.length);
  const slider = useSlider(Math.max(0, FOLDERS.findIndex((f) => f.key === folder)), 8);

  const menuRow = useMemo(() => rows.find((r) => r.chat.id === menu), [rows, menu]);
  const onPress = useCallback(
    (id: string) => {
      if (editing) {
        setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
        return;
      }
      openChat(id);
    },
    [editing],
  );
  const onLong = useCallback((id: string) => setMenu(id), []);
  // first paint only: the top rows slide in one after another (never while scrolling / on recycle)
  const intro = useRef(true);
  useEffect(() => {
    const t = setTimeout(() => (intro.current = false), 900);
    return () => clearTimeout(t);
  }, []);
  const renderItem = useCallback(
    ({ item, index }: { item: RowModel; index: number }) => {
      const row = <WgChatRow m={item} onPress={onPress} onLongPress={editing ? undefined : onLong} onAction={onAction as (id: string, a: RowAction) => void} selecting={editing} selected={picked.includes(item.chat.id)} />;
      return intro.current && index < 10 ? (
        <Rise i={index} dx={-14} dy={0} duration={300}>
          {row}
        </Rise>
      ) : (
        row
      );
    },
    [onPress, onLong, onAction, editing, picked],
  );

  const showArchiveRow = !archived && !query && folder === 'all' && archivedRows.length > 0;
  const archUnread = archivedRows.filter((r) => r.chat.unread > 0).length;
  const title = archived ? 'Archived Chats' : connection === 'online' ? 'Chats' : connection === 'offline' ? 'Waiting for network…' : 'Connecting…';

  const readAll = () => {
    const ids = picked.length ? picked : rows.map((r) => r.chat.id);
    for (const id of ids) {
      useWegram.getState().setMarkedUnread(id, false);
      if (useChats.getState().chats.find((ch) => ch.id === id)?.unread) markChatRead(id);
    }
    setEditing(false);
    setPicked([]);
  };
  const archivePicked = () => {
    for (const id of picked) if (id !== 'saved') useWegram.getState().toggleArchive(id);
    setEditing(false);
    setPicked([]);
  };
  const deletePicked = async () => {
    const ids = picked.filter((id) => id !== 'saved');
    if (!ids.length) return;
    if (!(await confirmAction(`Delete ${ids.length} chat${ids.length > 1 ? 's' : ''}?`, 'Messages are removed from this device. This can’t be undone.', 'Delete'))) return;
    for (const id of ids) {
      const ch = useChats.getState().chats.find((x) => x.id === id);
      if (ch && (ch.kind !== 'group' || ch.left)) {
        removeChat(id);
        useWegram.getState().forget(id);
      }
    }
    setEditing(false);
    setPicked([]);
  };

  return (
    <Screen list>
      <NavBar
        title={title}
        left={archived ? { icon: 'back', label: 'Chats', onPress: () => router.back() } : { label: editing ? 'Done' : 'Edit', bold: editing, onPress: () => (setEditing((e) => !e), setPicked([])) }}
        right={archived ? undefined : { icon: 'compose', a11y: 'New Message', onPress: () => router.push('/wg/new') }}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Search for messages or users" />
        {!archived && !query && totalChats > 0 ? (
          <View style={styles.folders} accessibilityRole="tablist">
            {FOLDERS.map((f, i) => {
              const on = folder === f.key;
              return (
                <View key={f.key} onLayout={slider.onLayout(i)}>
                  <Tap accessibilityRole="tab" accessibilityLabel={f.label} accessibilityState={{ selected: on }} onPress={() => setFolder(f.key)} style={styles.folder}>
                    <Text style={[styles.folderText, { color: on ? c.accent : c.textSecondary, fontFamily: on ? F.semi : F.medium }]}>{f.label}</Text>
                  </Tap>
                </View>
              );
            })}
            <Animated.View pointerEvents="none" style={[styles.folderLine, { backgroundColor: c.accent }, slider.style]} />
          </View>
        ) : null}
      </NavBar>
      <FlashList
        data={rows}
        keyExtractor={(r) => r.chat.id}
        renderItem={renderItem}
        extraData={`${editing}:${picked.join(',')}`}
        ListHeaderComponent={
          <>
            {!archived && !query ? <WgElsewhereRow /> : null}
            {showArchiveRow ? <ArchivedRow names={archivedRows.map((r) => r.chat.name).join(', ')} unread={archUnread} /> : null}
          </>
        }
        contentContainerStyle={{ paddingBottom: editing ? 70 : 8 }}
        ListEmptyComponent={
          !hydrated ? null : query ? (
            <Text style={[styles.noResults, { color: c.textSecondary }]}>No results for “{query}”</Text>
          ) : archived ? (
            <EmptyState icon="archive" title="No archived chats" text="Swipe left on a chat and tap Archive to move it here." />
          ) : folder !== 'all' ? (
            <EmptyState icon="tabChats" title={folder === 'unread' ? 'All caught up' : `No ${folder} chats`} text={folder === 'unread' ? 'You have no unread chats.' : 'Chats in this folder will appear here.'} />
          ) : (
            <EmptyState icon="tabChats" title="Start messaging" text="Find friends by their email or share your invite link.">
              <PillButton label="New Message" onPress={() => router.push('/wg/new')} c={c} />
            </EmptyState>
          )
        }
      />
      {editing ? (
        <Animated.View entering={FadeInDown.duration(180)} exiting={FadeOutDown.duration(150)} style={[styles.editBar, { backgroundColor: c.bar, borderTopColor: c.barBorder, paddingBottom: 10 }]}>
          <Tap accessibilityLabel={picked.length ? 'Read' : 'Read All'} onPress={readAll} style={styles.editBtn}>
            <Text style={[styles.editText, { color: c.accent }]}>{picked.length ? 'Read' : 'Read All'}</Text>
          </Tap>
          <Tap accessibilityLabel="Archive" onPress={archivePicked} disabled={!picked.length || archived} style={styles.editBtn}>
            <Text style={[styles.editText, { color: c.accent }]}>Archive</Text>
          </Tap>
          <Tap accessibilityLabel="Delete" onPress={() => void deletePicked()} disabled={!picked.length} style={styles.editBtn}>
            <Text style={[styles.editText, { color: c.red }]}>Delete</Text>
          </Tap>
        </Animated.View>
      ) : null}
      {menuRow ? (
        <ChatMenu
          m={menuRow}
          onAction={onAction}
          onDismiss={() => setMenu(null)}
          onOpen={() => {
            setMenu(null);
            openChat(menuRow.chat.id);
          }}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  folders: { flexDirection: 'row', paddingHorizontal: 8, marginTop: -2 },
  folder: { paddingHorizontal: 10, paddingTop: 4, height: 34, justifyContent: 'center' },
  folderText: { fontSize: 15, lineHeight: 20 },
  folderLine: { position: 'absolute', left: 0, bottom: 0, height: 3, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  archRow: { height: ROW_H, flexDirection: 'row', alignItems: 'center', paddingLeft: 8 },
  archAvatar: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  archBody: { flex: 1, height: ROW_H, justifyContent: 'center', paddingLeft: 10, paddingRight: 50 },
  archTitle: { fontFamily: F.semi, fontSize: 16, lineHeight: 21 },
  archNames: { fontFamily: F.regular, fontSize: 15, lineHeight: 19 },
  archSep: { position: 'absolute', left: 10, right: -50, bottom: 0, height: HAIR },
  archBadge: { position: 'absolute', right: 12, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  archBadgeText: { color: '#FFFFFF', fontFamily: F.medium, fontSize: 14, lineHeight: 18 },
  noResults: { fontFamily: F.regular, fontSize: 15, textAlign: 'center', paddingTop: 40 },
  editBar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 10, borderTopWidth: HAIR },
  editBtn: { paddingVertical: 4, paddingHorizontal: 4 },
  editText: { fontFamily: F.regular, fontSize: 17 },
});
