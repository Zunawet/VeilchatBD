import { FlashList } from '@shopify/flash-list';
import { useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { MemberRow, contactSubtitle } from '@/components/groups/MemberRow';
import { Icon } from '@/components/icons/Icon';
import { PillButtons } from '@/components/ui/PillButtons';
import { Pressable } from '@/components/ui/Pressable';
import { Sheet } from '@/components/ui/Sheet';
import { RowSkeletonList } from '@/components/motion/Skeleton';
import { useReveal } from '@/hooks/useHydrated';
import { useOpenSession } from '@/hooks/useOpenSession';
import { Text } from '@/components/ui/Text';
import { MAX_GROUP_MEMBERS } from '@/p2p/protocol';
import { useChats } from '@/store/chats';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { springs } from '@/theme/motion';
import { states, typography } from '@/theme/tokens';
import { NO_PIN } from '@/theme/lists';

const F = metrics.addFriend.field;
const S = metrics.sheet;

/** Add Function _ Add members to group (+ Select Members): searchable contact list with checkboxes. */
export function AddMembersSheet({ visible, initial, onDone, onClose }: { visible: boolean; initial: string[]; onDone: (ids: string[]) => void; onClose: () => void }) {
  // stays mounted during the slide-out; a fresh picker (selection from `initial`) on every open
  const session = useOpenSession(visible);
  return (
    <Sheet visible={visible} title="Add members to group" onClose={onClose} top={metrics.statusTop}>
      <Picker key={session} initial={initial} onDone={onDone} onClose={onClose} />
    </Sheet>
  );
}

function Picker({ initial, onDone, onClose }: { initial: string[]; onDone: (ids: string[]) => void; onClose: () => void }) {
  const { colors } = useTheme();
  const chats = useChats((s) => s.chats);
  const ready = useReveal('add-members');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string[]>(initial);
  // me + picked ≤ 50
  const full = picked.length >= MAX_GROUP_MEMBERS - 1;

  const contacts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return chats.filter((c) => c.kind !== 'group' && !c.demo && (!q || c.name.toLowerCase().includes(q) || (c.email ?? '').includes(q)));
  }, [chats, query]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : full ? p : [...p, id]));

  return (
    <View style={styles.fill}>
      <View style={[styles.search, { borderColor: colors.fieldBorder }]}>
        <Icon name="Outline_Magnifer" size={metrics.buttonMd.icon} color={colors.searchIcon} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search"
          placeholderTextColor={colors.fieldPlaceholder}
          accessibilityLabel="Search contacts"
          style={[typography['16/regular'], styles.input, { color: colors.fieldText }, query ? null : { opacity: states.placeholderOpacity }]}
        />
      </View>
      {!ready ? (
        <View style={styles.skeleton}>
          <RowSkeletonList label="Loading contacts" />
        </View>
      ) : (
      <FlashList
          // FlashList v2 keeps the visible rows pinned when data changes (on by default). For these lists that
          // means a chat moving to the top (every new message) scrolls the list away from the user — off.
          maintainVisibleContentPosition={NO_PIN}
        data={contacts}
        keyExtractor={(c) => c.id}
        extraData={picked}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={
          <Text variant="16/regular" color="textMuted" align="center">
            {query ? `No contacts match “${query}”` : 'Add friends first — groups are made from your contacts.'}
          </Text>
        }
        renderItem={({ item }) => {
          const on = picked.includes(item.id);
          const disabled = !on && full;
          return (
            <Pressable
              accessibilityLabel={item.name}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled }}
              disabled={disabled}
              feedback="row"
              onPress={() => toggle(item.id)}
              style={disabled ? { opacity: states.disabledOpacity } : null}>
              <MemberRow
                name={item.name}
                subtitle={contactSubtitle(item)}
                avatar={item.avatar}
                right={
                  on ? (
                    <Animated.View entering={ZoomIn.springify().damping(springs.pop.damping).stiffness(springs.pop.stiffness)} style={styles.check}>
                      <Icon name="Custom_CheckboxOn" original size={metrics.auth.checkbox} />
                    </Animated.View>
                  ) : (
                    <View style={styles.check}>
                      <Icon name="Outline_Stop" size={metrics.auth.checkbox} color={colors.fieldBorder} />
                    </View>
                  )
                }
              />
            </Pressable>
          );
        }}
      />
      )}
      {full ? (
        <Text variant="12/regular" color="textMeta" align="center" accessibilityLiveRegion="polite">
          Groups can have up to {MAX_GROUP_MEMBERS} members
        </Text>
      ) : null}
      <View style={styles.buttons}>
        <PillButtons cancel="Cancel" confirm="Add" onCancel={onClose} onConfirm={() => onDone(picked)} />
      </View>
    </View>
  );
}

function Separator() {
  return <View style={styles.sep} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  search: {
    marginTop: S.titleToSearch,
    marginHorizontal: metrics.frame.margin,
    height: F.height,
    borderWidth: F.border,
    borderRadius: F.radius,
    paddingHorizontal: F.padX,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: { flex: 1, marginLeft: S.searchGap, padding: 0, outlineWidth: 0 },
  list: { paddingTop: S.listGap, paddingHorizontal: metrics.frame.margin, paddingBottom: S.listGap },
  sep: { height: metrics.addFriend.rowGap },
  skeleton: { flex: 1, paddingTop: S.listGap, overflow: 'hidden' },
  check: { width: S.check, height: S.check, alignItems: 'center', justifyContent: 'center' },
  buttons: { marginTop: S.listGap, marginBottom: S.membersBottomExtra },
});
