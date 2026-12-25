/**
 * Veilgram Settings → Accounts (Telegram-style): every account on this phone, tap to switch
 * instantly. Check on the open account, unread badges on the others, "Signed out · tap to log in".
 * Long-press an account for Log Out / Remove.
 */
import { Platform } from 'react-native';

import { addAccount, askLogout, askRemove, openAccount, useAccountList } from '@/accounts/actions';
import { accountBadge, MAX_ACCOUNTS, type AccountEntry } from '@/accounts/store';
import { confirmAction } from '@/utils/notice';
import { Row, Section, WgAvatar } from '@/wegram/ui';

async function longPress(a: AccountEntry, isActive: boolean) {
  if (isActive || !a.signedIn) {
    if (a.signedIn) await askLogout(a);
    else await askRemove(a);
    return;
  }
  // web has no action sheet: ask about logging out first, then offer removal
  if (Platform.OS === 'web') {
    if (await confirmAction(`${a.name || a.email}`, 'Log out of this account? (Cancel to see Remove.)', 'Log Out')) await askLogout(a);
    else await askRemove(a);
    return;
  }
  await askLogout(a);
}

export function AccountsSection({ i = 0 }: { i?: number }) {
  const { list, active, full } = useAccountList();
  const rows = [...list.filter((a) => a.slot === active), ...list.filter((a) => a.slot !== active)];
  return (
    <Section i={i} header="Accounts" footer={`Only the open account is connected; the others are checked quietly for new messages. Up to ${MAX_ACCOUNTS} accounts.`}>
      {rows.map((a) => {
        const isActive = a.slot === active;
        const badge = accountBadge(a);
        const name = a.name || a.email;
        return (
          <Row
            key={a.slot}
            label={name}
            subtitle={isActive ? a.email : !a.signedIn ? 'Signed out · tap to log in' : undefined}
            left={<WgAvatar id={a.publicKey || a.email} name={name} size={30} uri={a.avatar} />}
            check={isActive}
            badge={!isActive && a.signedIn && badge > 0 ? badge : undefined}
            onPress={isActive ? undefined : () => void openAccount(a)}
            onLongPress={() => void longPress(a, isActive)}
            a11y={isActive ? `${name}, active account` : !a.signedIn ? `${name}, signed out. Log in` : `Switch to ${name}${badge ? `, ${badge} new messages` : ''}`}
            testID={`wg-account-${a.slot}`}
          />
        );
      })}
      <Row icon="plus" label={full ? `Add Account (maximum ${MAX_ACCOUNTS})` : 'Add Account'} tone="accent" onPress={full ? undefined : addAccount} last testID="wg-account-add" />
    </Section>
  );
}
