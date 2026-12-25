/**
 * Chat list hint: "3 new messages for Jane · Switch" when another account on this phone has
 * messages waiting (from the quiet background check). Tap = switch to that account instantly.
 * Slides open / closed with the list (Collapse) — never pops.
 */
import { useState } from 'react';
import { StyleSheet, Text as RNText, View } from 'react-native';

import { openAccount } from '@/accounts/actions';
import { accountBadge, useAccounts, type AccountEntry } from '@/accounts/store';
import { Icon } from '@/components/icons/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { Bump, Collapse } from '@/motion/kit';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';
import { WgIcon } from '@/wegram/Icon';
import { F, useWg } from '@/wegram/theme';
import { HAIR, Tap, WgAvatar } from '@/wegram/ui';

/** the other signed-in account with the most waiting messages (and how many accounts have some) */
function useBusiest(): { top: AccountEntry | null; total: number; accounts: number } {
  const list = useAccounts((s) => s.list);
  const active = useAccounts((s) => s.active);
  let top: AccountEntry | null = null;
  let total = 0;
  let accounts = 0;
  for (const a of list) {
    if (!a.signedIn || a.slot === active) continue;
    const n = accountBadge(a);
    if (!n) continue;
    total += n;
    accounts += 1;
    if (!top || n > accountBadge(top)) top = a;
  }
  return { top, total, accounts };
}

/** keep the last non-empty value so the banner can slide closed instead of vanishing */
function useLast<T extends { top: AccountEntry | null; total: number; accounts: number }>(
  v: T,
): T & { open: boolean } {
  const [last, setLast] = useState(v);
  // React's "adjust state while rendering" pattern; field compare so it settles in one pass
  if (v.top && (v.top !== last.top || v.total !== last.total || v.accounts !== last.accounts)) {
    setLast(v);
  }
  return { ...(v.top ? v : last), open: !!v.top };
}

const textFor = (top: AccountEntry, total: number, accounts: number) => {
  const who = (top.name || top.email).split(' ')[0];
  return accounts > 1 ? `${total} new messages in your other accounts` : `${total} new ${total === 1 ? 'message' : 'messages'} for ${who}`;
};

/** Veilchat look: soft card at the top of the chat list */
export function ElsewhereBanner() {
  const { colors } = useTheme();
  const { top, total, accounts, open } = useLast(useBusiest());
  return (
    <Collapse open={open}>
      {top ? (
        <View style={styles.wrap}>
          <Pressable accessibilityLabel={`${textFor(top, total, accounts)}. Switch to ${top.name || top.email}`} feedback="row" haptic onPress={() => void openAccount(top)} style={[styles.card, { backgroundColor: colors.softButtonBg }]} testID="elsewhere-banner">
            <Avatar uri={top.avatar} name={top.name || top.email} size={28} />
            <Text variant="14/medium" color="textPrimary" numberOfLines={1} style={styles.text}>
              {textFor(top, total, accounts)}
            </Text>
            <Bump value={total}>
              <View style={[styles.pill, { backgroundColor: colors.solidButtonBg }]}>
                <Text variant="12/semiBold" color="onPrimary">
                  Switch
                </Text>
                <Icon name="Outline_AltArrowRight" size={14} color={colors.onPrimary} />
              </View>
            </Bump>
          </Pressable>
        </View>
      ) : null}
    </Collapse>
  );
}

/** Veilgram look: a plain list cell above the chats */
export function WgElsewhereRow() {
  const c = useWg();
  const { top, total, accounts, open } = useLast(useBusiest());
  return (
    <Collapse open={open}>
      {top ? (
        <Tap accessibilityLabel={`${textFor(top, total, accounts)}. Switch to ${top.name || top.email}`} onPress={() => void openAccount(top)} highlight={c.cellPressed} style={[styles.wgRow, { backgroundColor: c.list, borderBottomColor: c.sep }]} testID="wg-elsewhere">
          <WgAvatar id={top.publicKey || top.email} name={top.name || top.email} size={28} uri={top.avatar} />
          <RNText numberOfLines={1} style={[styles.wgText, { color: c.text }]}>
            {textFor(top, total, accounts)}
          </RNText>
          <RNText style={[styles.wgLink, { color: c.accent }]}>Switch</RNText>
          <WgIcon name="chevronRight" size={14} color={c.accent} width={2.4} />
        </Tap>
      ) : null}
    </Collapse>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 12 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 10, paddingRight: 8, paddingVertical: 8, borderRadius: radius.lg },
  text: { flex: 1, minWidth: 0 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 28, paddingLeft: 12, paddingRight: 8, borderRadius: radius.full },
  wgRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 9, borderBottomWidth: HAIR },
  wgText: { flex: 1, minWidth: 0, fontFamily: F.regular, fontSize: 15 },
  wgLink: { fontFamily: F.medium, fontSize: 15 },
});
