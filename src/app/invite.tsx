import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useState } from 'react';
import { AccessibilityInfo, Linking, Platform, Share, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { PageHeader } from '@/components/PageHeader';
import { IconButtonMd } from '@/components/ui/Buttons';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { inviteLink } from '@/p2p/invite';
import { useIdentity } from '@/store/identity';
import { useTheme } from '@/theme/ThemeProvider';
import { socialTiles } from '@/theme/assets';
import { layoutStyles } from '@/theme/layoutStyles';
import { spacing } from '@/theme/tokens';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { Rise } from '@/motion/kit';

const I = metrics.invite;
type Target = keyof typeof socialTiles;

const LABELS: Record<Target, string> = {
  twitter: 'X (Twitter)',
  facebook: 'Facebook',
  messenger: 'Messenger',
  discord: 'Discord',
  skype: 'Skype',
  telegram: 'Telegram',
  wechat: 'WeChat',
  whatsapp: 'WhatsApp',
};

/** web share intents; apps without one (Discord, WeChat) get the link copied + the system share sheet */
function shareUrl(t: Target, link: string, text: string): string | null {
  const u = encodeURIComponent(link);
  const m = encodeURIComponent(`${text} ${link}`);
  switch (t) {
    case 'twitter':
      return `https://twitter.com/intent/tweet?text=${m}`;
    case 'facebook':
      return `https://www.facebook.com/sharer/sharer.php?u=${u}`;
    case 'messenger':
      return `fb-messenger://share?link=${u}`;
    case 'skype':
      return `https://web.skype.com/share?url=${u}&text=${encodeURIComponent(text)}`;
    case 'telegram':
      return `https://t.me/share/url?url=${u}&text=${encodeURIComponent(text)}`;
    case 'whatsapp':
      return `https://wa.me/?text=${m}`;
    default:
      return null;
  }
}

/** Frame: Invite Friends_2 — 4 × 2 share tiles. Each one shares this device's invite link. */
export default function InviteScreen() {
  const { colors } = useTheme();
  const me = useIdentity((s) => s.identity);
  const [note, setNote] = useState<string | null>(null);
  const link = me ? inviteLink(me.publicKey, me.displayName) : '';
  const text = 'Chat with me on Veilchat (end-to-end encrypted):';

  const flash = (msg: string) => {
    setNote(msg);
    AccessibilityInfo.announceForAccessibility(msg);
    setTimeout(() => setNote(null), motion.toast);
  };
  const systemShare = async () => {
    try {
      await Share.share({ message: `${text} ${link}` });
    } catch {
      flash((await copy()) ? 'Invite link copied' : 'Copy your invite link below');
    }
  };
  const copy = async (): Promise<boolean> => {
    try {
      await Clipboard.setStringAsync(link);
      return true;
    } catch {
      return false;
    }
  };
  const open = async (t: Target) => {
    if (!link) return;
    if (Platform.OS === 'web') {
      // browsers: the link itself is what you need (open it in another window to be the friend)
      flash((await copy()) ? 'Invite link copied' : 'Copy your invite link below');
      return;
    }
    const url = shareUrl(t, link, text);
    if (url) {
      try {
        await Linking.openURL(url);
        return;
      } catch {
        // app not installed → fall through to the share sheet
      }
    }
    await copy();
    flash(`Link copied — paste it in ${LABELS[t]}`);
    await systemShare();
  };

  const targets = Object.keys(socialTiles) as Target[];
  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <PageHeader title="Invite Friends" right={<IconButtonMd icon="Outline_MenuDots" label="More sharing options" onPress={() => void systemShare()} filled />} />
      <View style={styles.grid}>
        {targets.map((t, i) => (
          <Rise key={t} i={i} from={0.8} dy={6} duration={280}>
            <Pressable accessibilityLabel={`Invite via ${LABELS[t]}`} haptic feedback="chip" onPress={() => void open(t)}>
              <Image source={socialTiles[t]} style={styles.tile} />
            </Pressable>
          </Rise>
        ))}
      </View>
      {note || Platform.OS === 'web' ? (
        <Animated.View entering={FadeIn.duration(motion.popup)} style={styles.note}>
          {note ? (
            <Text variant="16/regular" color="textMeta" align="center" accessibilityLiveRegion="polite">
              {note}
            </Text>
          ) : null}
          {Platform.OS === 'web' ? (
            <Text variant="12/medium" color="textMeta" align="center" selectable accessibilityLabel="Your invite link" style={styles.link}>
              {link}
            </Text>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    position: 'absolute',
    top: I.top,
    left: I.left,
    width: I.tile * 4 + I.gapX * 3,
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: I.gapX,
    rowGap: I.gapY,
  },
  tile: { width: I.tile, height: I.tile },
  link: { marginTop: spacing[3] },
  note: { position: 'absolute', top: I.top + I.tile * 2 + I.gapY * 3, left: metrics.frame.margin, right: metrics.frame.margin },
});
