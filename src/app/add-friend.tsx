import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, StyleSheet, TextInput, View } from 'react-native';

import { HeaderBand } from '@/components/chats/HeaderBand';
import { Icon } from '@/components/icons/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { IconButtonMd } from '@/components/ui/Buttons';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { lookupEmail } from '@/p2p/directory';
import { parseInvite } from '@/p2p/invite';
import { addFriend } from '@/p2p/engine';
import { useChats } from '@/store/chats';
import { useIdentity } from '@/store/identity';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { states, typography } from '@/theme/tokens';
import { motion } from '@/theme/motion';
import { isEmail, normalizeEmail } from '@/utils/email';
import { goBack } from '@/utils/nav';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { ListRowEnter } from '@/components/motion/LayoutSafeEnter';
import { NO_PIN } from '@/theme/lists';
import { Spinner } from '@/components/motion/Spinner';
import { RowSkeletonList } from '@/components/motion/Skeleton';
import { Float } from '@/components/motion/Float';
import { chatHref } from '@/wegram/mode';

const F = metrics.addFriend;

type Hit = { peerId: string; name: string; email: string; known: boolean; verified: boolean };

/** Frames: Add Function / Add Friend (empty) and / Searching. */
export default function AddFriendScreen() {
  const { colors } = useTheme();
  const me = useIdentity((s) => s.identity);
  const chats = useChats((s) => s.chats);
  const [query, setQuery] = useState('');
  const q = normalizeEmail(query);
  /** directory answer for `q` (results for an older query are ignored → no reset needed) */
  const [answer, setAnswer] = useState<{ q: string; hits: Hit[] } | null>(null);
  const lookupWanted = isEmail(q) && q !== me?.email;
  const remote = useMemo(() => (answer && answer.q === q ? answer.hits : []), [answer, q]);
  const searching = lookupWanted && answer?.q !== q;

  // Existing contacts: prefix match on their email or name (local, instant).
  const local = useMemo<Hit[]>(() => {
    if (!q) return [];
    return chats
      .filter((c) => !c.demo && ((c.email ?? '').startsWith(q) || c.name.toLowerCase().startsWith(q)))
      .map((c) => ({ peerId: c.id, name: c.name, email: c.email ?? '', known: true, verified: true }));
  }, [chats, q]);

  // Directory: exact match on a full, verified email address.
  useEffect(() => {
    if (!lookupWanted) return;
    let alive = true;
    void lookupEmail(q).then((hits) => {
      if (!alive) return;
      const list = hits.filter((h) => h.peerId !== me?.publicKey).map((h) => ({ ...h, known: chats.some((c) => c.id === h.peerId) }));
      setAnswer({ q, hits: list });
      AccessibilityInfo.announceForAccessibility(list.length ? `${list.length} result${list.length > 1 ? 's' : ''}` : 'No Veilchat user found for this email');
    });
    return () => {
      alive = false;
    };
    // chats intentionally omitted: re-query only when the address changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, lookupWanted, me?.publicKey]);

  const results = useMemo(() => {
    const seen = new Set(local.map((h) => h.peerId));
    return [...local, ...remote.filter((h) => !seen.has(h.peerId))];
  }, [local, remote]);

  const open = async (h: Hit) => {
    if (!h.known) await addFriend(h.peerId, h.name || undefined);
    router.replace(chatHref(h.peerId));
  };

  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <HeaderBand>
        <View style={styles.titleRow}>
          <Text variant="22/semiBold" color="textOnBand" align="center" accessibilityRole="header">
            Add Friend
          </Text>
          <View style={styles.back}>
            <IconButtonMd icon="Outline_ArrowLeft" label="Back" onPress={() => goBack()} iconColor={colors.textOnBand} />
          </View>
        </View>
      </HeaderBand>

      <View style={[styles.field, { borderColor: colors.fieldBorder }]}>
        <Icon name="Bold_Letter" size={metrics.buttonMd.icon} color={colors.icon} />
        <TextInput
          value={query}
          onChangeText={(v) => {
            // A pasted invite link / peer id adds the friend directly.
            const invite = parseInvite(v);
            if (invite && invite.peerId !== me?.publicKey) {
              void open({ peerId: invite.peerId, name: invite.name ?? '', email: '', known: chats.some((c) => c.id === invite.peerId), verified: true });
              return;
            }
            setQuery(v);
          }}
          placeholder="Enter Email or Invite Link"
          placeholderTextColor={colors.fieldPlaceholder}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          autoFocus
          accessibilityLabel="Friend's email, or paste an invite link"
          style={[typography['16/regular'], styles.number, { color: colors.fieldText }, query ? null : { opacity: states.placeholderOpacity }]}
        />
        {searching ? <Spinner label="Searching" /> : null}
      </View>
      {searching && results.length === 0 ? (
        <Animated.View entering={FadeIn.duration(motion.popup)} exiting={FadeOut.duration(motion.popup)} style={styles.searchingRows}>
          <RowSkeletonList rows={metrics.skeleton.searchRows} label="Searching" />
        </Animated.View>
      ) : null}
      {isEmail(q) && !searching && results.length === 0 ? (
        <Animated.View entering={FadeIn.duration(motion.popup)} style={styles.none}>
          <Text variant="16/regular" color="textMeta" align="center" accessibilityLiveRegion="polite">
            {q === me?.email ? 'That’s your own email' : 'No Veilchat user with this email yet.\nNew accounts show up in search about an hour after they first sign in. Or share your invite link (More → Invite Friends).'}
          </Text>
        </Animated.View>
      ) : null}

      {results.length === 0 && !searching ? (
        <Animated.View entering={FadeIn.duration(motion.screen)} exiting={FadeOut.duration(motion.popup)} style={styles.illustration} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Float style={styles.illustrationArt}>
            <Icon name="Outline_CardSearch" color={colors.illustration} />
          </Float>
        </Animated.View>
      ) : (
        <FlashList
          // FlashList v2 keeps the visible rows pinned when data changes (on by default). For these lists that
          // means a chat moving to the top (every new message) scrolls the list away from the user — off.
          maintainVisibleContentPosition={NO_PIN}
          data={results}
          keyExtractor={(h) => h.peerId}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={Separator}
          renderItem={({ item, index }) => (
            <ListRowEnter index={index} style={styles.row}>
              <Avatar name={item.name} size={metrics.buttonMd.size} />
              <View style={styles.rowText}>
                <Text variant="16/semiBold" numberOfLines={1}>
                  {item.name}
                </Text>
                <Text variant="12/semiBold" color="textMeta" numberOfLines={1}>
                  {(item.verified ? '' : 'Unverified · ') + (item.email || `${item.peerId.slice(0, 8)}…${item.peerId.slice(-4)}`)}
                </Text>
              </View>
              <Pressable
                accessibilityLabel={item.known ? `Open chat with ${item.name}` : `Add ${item.name} as a friend`}
                onPress={() => void open(item)}
                style={styles.add}>
                <Icon name="Outline_UserPlus" size={metrics.buttonMd.icon} color={colors.illustration} />
              </Pressable>
            </ListRowEnter>
          )}
        />
      )}
    </View>
  );
}

function Separator() {
  return <View style={styles.sep} />;
}

const styles = StyleSheet.create({
  titleRow: { height: 0, justifyContent: 'center', marginTop: F.titleCenter - metrics.chats.headerCenter },
  back: { position: 'absolute', left: metrics.frame.margin, top: -metrics.buttonMd.size / 2 },
  field: {
    position: 'absolute',
    top: F.field.top,
    left: metrics.frame.margin,
    right: metrics.frame.margin,
    height: F.field.height,
    borderWidth: F.field.border,
    borderRadius: F.field.radius,
    paddingHorizontal: F.field.padX,
    flexDirection: 'row',
    alignItems: 'center',
  },
  number: { flex: 1, marginLeft: F.field.numberGap, padding: 0, outlineWidth: 0 },
  none: { position: 'absolute', top: F.listTop, left: metrics.frame.margin, right: metrics.frame.margin },
  searchingRows: { position: 'absolute', top: F.listTop, left: 0, right: 0 },
  illustration: { position: 'absolute', left: F.illustration.left, top: F.illustration.top },
  illustrationArt: { opacity: states.illustrationOpacity },
  list: { paddingTop: F.listTop - metrics.chats.band },
  sep: { height: F.rowGap },
  row: { height: F.rowHeight, marginHorizontal: metrics.frame.margin, flexDirection: 'row', alignItems: 'center' },
  rowText: { flex: 1, marginLeft: metrics.conversation.contactTextLeft - metrics.frame.margin - metrics.buttonMd.size },
  add: { width: F.addButton, height: F.addButton, alignItems: 'center', justifyContent: 'center' },
});
