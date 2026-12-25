/**
 * Settings → Account (Veilchat look): every account on this phone, instant switch on tap.
 * Active account first with a ring + check; others show unread badges from the quiet check, or a
 * "Signed out" pill (tap = log in again). ⋯ / long-press opens that account's actions inline.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { addAccount, askLogout, askRemove, openAccount, useAccountList } from '@/accounts/actions';
import { accountBadge, MAX_ACCOUNTS, type AccountEntry } from '@/accounts/store';
import { Icon, type IconName } from '@/components/icons/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { Gradient } from '@/components/ui/Gradient';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { Bump, Collapse, Presence, Rise } from '@/motion/kit';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

const AV = 40;

export function AccountSwitcher({ i = 0, onDone }: { i?: number; /** e.g. close the sheet after a switch starts */ onDone?: () => void }) {
  const { colors } = useTheme();
  const { list, active, signedIn, full } = useAccountList();
  const [open, setOpen] = useState<number | null>(null);
  // active account first, the rest in the order they were added
  const rows = [...list.filter((a) => a.slot === active), ...list.filter((a) => a.slot !== active)];

  const run = (fn: () => unknown) => {
    setOpen(null);
    onDone?.();
    void fn();
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.hairline }]} accessibilityRole="list" accessibilityLabel="Accounts">
      {rows.map((a, k) => (
        <Rise key={a.slot} i={i + k} dy={8}>
          {k > 0 ? <View style={[styles.sep, { backgroundColor: colors.hairline }]} /> : null}
          <AccountRow
            a={a}
            isActive={a.slot === active}
            open={open === a.slot}
            onToggle={() => setOpen((o) => (o === a.slot ? null : a.slot))}
            onOpen={() => (a.slot === active ? setOpen((o) => (o === a.slot ? null : a.slot)) : run(() => openAccount(a)))}
            onLogout={() => run(() => askLogout(a))}
            onRemove={() => run(() => askRemove(a))}
          />
        </Rise>
      ))}
      <Rise i={i + rows.length} dy={8}>
        <View style={[styles.sep, { backgroundColor: colors.hairline }]} />
        <Pressable
          accessibilityLabel={full ? `Add account. Maximum ${MAX_ACCOUNTS} accounts reached` : 'Add account'}
          accessibilityState={{ disabled: full }}
          disabled={full}
          feedback="row"
          haptic
          onPress={() => run(addAccount)}
          style={styles.row}
          testID="account-add">
          <View style={[styles.addIcon, { backgroundColor: colors.softButtonBg }]}>
            <Icon name="Outline_UserPlus" size={22} color={colors.softButtonText} />
          </View>
          <View style={styles.text}>
            <Text variant="16/semiBold" color="cardLink">
              Add account
            </Text>
            <Text variant="12/regular" color="textMeta" numberOfLines={1}>
              {full ? `Maximum ${MAX_ACCOUNTS} accounts` : `${signedIn} of ${MAX_ACCOUNTS} signed in · switch instantly`}
            </Text>
          </View>
        </Pressable>
      </Rise>
    </View>
  );
}

function AccountRow({ a, isActive, open, onToggle, onOpen, onLogout, onRemove }: { a: AccountEntry; isActive: boolean; open: boolean; onToggle: () => void; onOpen: () => void; onLogout: () => void; onRemove: () => void }) {
  const { colors } = useTheme();
  const badge = accountBadge(a);
  const name = a.name || a.email;
  const label = isActive ? `${name}, active account` : !a.signedIn ? `${name}, signed out. Log in` : `Switch to ${name}${badge ? `, ${badge} new messages` : ''}`;
  return (
    <View>
      <View style={styles.rowWrap}>
        <Pressable accessibilityLabel={label} accessibilityState={{ selected: isActive }} feedback="row" onPress={onOpen} onLongPress={onToggle} style={[styles.row, styles.rowMain]} testID={`account-${a.slot}`}>
          <View style={[styles.avatarWrap, !a.signedIn ? styles.dim : null]}>
            {isActive ? (
              <Gradient kind="lightBlue" style={styles.ring}>
                <View style={[styles.ringGap, { backgroundColor: colors.surface }]}>
                  <Avatar uri={a.avatar} name={name} size={AV - 6} />
                </View>
              </Gradient>
            ) : (
              <Avatar uri={a.avatar} name={name} size={AV} />
            )}
            {isActive ? (
              <Rise from={0.3} dy={0} duration={240} style={[styles.check, { backgroundColor: colors.solidButtonBg, borderColor: colors.surface }]}>
                <Icon name="Outline_CheckRead" size={10} color={colors.onPrimary} />
              </Rise>
            ) : null}
          </View>
          <View style={[styles.text, !a.signedIn ? styles.dim : null]}>
            <Text variant="16/semiBold" color="textPrimary" numberOfLines={1}>
              {name}
            </Text>
            <Text variant="12/regular" color="textMeta" numberOfLines={1}>
              {a.email}
            </Text>
          </View>
          {isActive ? (
            <Rise from={0.8} dy={0}>
              <View style={[styles.pill, { backgroundColor: colors.softButtonBg }]}>
                <Text variant="12/semiBold" color="softButtonText">
                  Active
                </Text>
              </View>
            </Rise>
          ) : !a.signedIn ? (
            <View style={[styles.pill, { backgroundColor: colors.pillMuted }]}>
              <Text variant="12/medium" color="textMeta">
                Signed out
              </Text>
            </View>
          ) : (
            <Presence show={badge > 0} from={0.4}>
              <Bump value={badge} to={1.2}>
                <View style={[styles.badge, { backgroundColor: colors.badgeBg }]}>
                  <Text variant="12/semiBold" color="badgeText">
                    {badge > 99 ? '99+' : badge}
                  </Text>
                </View>
              </Bump>
            </Presence>
          )}
        </Pressable>
        <Pressable accessibilityLabel={`More options for ${name}`} accessibilityState={{ expanded: open }} feedback="chip" onPress={onToggle} style={styles.more}>
          <Icon name="Outline_MenuDots" size={18} color={colors.icon} />
        </Pressable>
      </View>
      <Collapse open={open}>
        <View style={styles.actions}>
          {!isActive ? <Action icon={a.signedIn ? 'Outline_ArrowRight' : 'Outline_Login3'} label={a.signedIn ? 'Switch' : 'Log in'} onPress={onOpen} /> : null}
          {a.signedIn ? <Action icon="Outline_Logout3" label="Log out" onPress={onLogout} /> : null}
          {!isActive ? <Action icon="Outline_TrashBinMinimalistic2" label="Remove" danger onPress={onRemove} /> : null}
        </View>
      </Collapse>
    </View>
  );
}

function Action({ icon, label, danger, onPress }: { icon: IconName; label: string; danger?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const tint = danger ? colors.danger : colors.softButtonText;
  return (
    <Pressable accessibilityLabel={label} feedback="chip" haptic onPress={onPress} style={[styles.action, { backgroundColor: danger ? 'rgba(244, 67, 54, 0.10)' : colors.softButtonBg }]}>
      <Icon name={icon} size={16} color={tint} />
      <Text variant="12/semiBold" color={danger ? 'danger' : 'softButtonText'}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 16 + AV + 12 },
  rowWrap: { flexDirection: 'row', alignItems: 'center', paddingRight: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  rowMain: { flex: 1, paddingRight: 4 },
  avatarWrap: { width: AV, height: AV },
  ring: { width: AV, height: AV, borderRadius: AV / 2, alignItems: 'center', justifyContent: 'center' },
  ringGap: { width: AV - 4, height: AV - 4, borderRadius: (AV - 4) / 2, alignItems: 'center', justifyContent: 'center' },
  check: { position: 'absolute', right: -2, bottom: -2, width: 16, height: 16, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.6 },
  text: { flex: 1, minWidth: 0 },
  pill: { height: 22, paddingHorizontal: 10, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  badge: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  more: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  addIcon: { width: AV, height: AV, borderRadius: AV / 2, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingLeft: 16 + AV + 12, paddingRight: 16, paddingBottom: 12 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingHorizontal: 12, borderRadius: radius.full },
});
