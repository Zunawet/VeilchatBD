import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutLeft, LinearTransition } from 'react-native-reanimated';

import { HeaderBand } from '@/components/chats/HeaderBand';
import { AddMembersSheet } from '@/components/groups/AddMembersSheet';
import { MemberRow, contactSubtitle } from '@/components/groups/MemberRow';
import { Icon } from '@/components/icons/Icon';
import { FormField } from '@/components/ui/FormField';
import { GradientButton, IconButtonMd } from '@/components/ui/Buttons';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { goBack } from '@/utils/nav';
import { createGroup, engineReady } from '@/p2p/engine';
import { notice } from '@/utils/notice';
import { useFrameInsets } from '@/hooks/useInsets';
import { useChats } from '@/store/chats';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { radius } from '@/theme/tokens';
import { chatHref } from '@/wegram/mode';

const G = metrics.createGroup;

/** Frames: Add Function _ Create Group / Added Members. */
export default function CreateGroupScreen() {
  const { colors } = useTheme();
  const { bottom } = useFrameInsets();
  const chats = useChats((s) => s.chats);
  const [name, setName] = useState('');
  const { member } = useLocalSearchParams<{ member?: string }>();
  // "Add To Group" on User Information pre-selects that contact
  const [members, setMembers] = useState<string[]>(member ? [member] : []);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const ready = !!name.trim() && members.length > 0;

  // Figma shows the CTA fully enabled on the empty form: tapping it explains what is missing instead
  const [tried, setTried] = useState(false);
  const nameErr = tried && !name.trim() ? 'Give the group a name' : undefined;

  const create = async () => {
    if (busy) return;
    if (!ready) {
      setTried(true);
      if (name.trim() && members.length === 0) setPicking(true);
      return;
    }
    setBusy(true);
    // the P2P engine may still be starting (right after login / reload)
    const id = (await engineReady()) ? await createGroup(name, members) : null;
    setBusy(false);
    if (id) router.replace(chatHref(id));
    else notice('Couldn’t create the group', 'Veilchat is still connecting. Check your internet connection and try again.');
  };

  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <HeaderBand>
        <View style={styles.titleRow}>
          <Text variant="22/semiBold" color="textOnBand" align="center" accessibilityRole="header">
            Create Group
          </Text>
          <View style={styles.back}>
            <IconButtonMd icon="Outline_ArrowLeft" label="Back" onPress={() => goBack()} iconColor={colors.textOnBand} />
          </View>
        </View>
      </HeaderBand>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <FormField label="Name Group" value={name} onChangeText={setName} placeholder="Enter Name Group" error={nameErr} maxLength={64} autoCapitalize="sentences" returnKeyType="done" />
        <Text variant="14/regular" color="fieldLabel" style={styles.membersLabel}>
          Members
        </Text>
        <Pressable accessibilityLabel="Add members to group" haptic onPress={() => setPicking(true)} style={[styles.add, { backgroundColor: colors.addRowBg }]}>
          <Icon name="Custom_PlusThin" size={G.addIcon} color={colors.addRowText} />
          <Text variant="18/medium" color="addRowText" style={styles.addLabel}>
            Add members to group
          </Text>
        </Pressable>
        <View style={styles.list}>
          {members.map((id) => {
            const c = chats.find((x) => x.id === id);
            if (!c) return null;
            return (
              <Animated.View key={id} entering={FadeInDown.duration(motion.bubble)} exiting={FadeOutLeft.duration(motion.popup)} layout={LinearTransition.duration(motion.popup)}>
                <MemberRow
                  name={c.name}
                  subtitle={contactSubtitle(c)}
                  avatar={c.avatar}
                  right={
                    <Pressable accessibilityLabel={`Remove ${c.name}`} feedback="chip" hitSlop={10} onPress={() => setMembers((m) => m.filter((x) => x !== id))}>
                      <View style={layoutStyles.cross}>
                        <Icon name="Custom_PlusThin" size={G.remove} color={colors.removeIcon} />
                      </View>
                    </Pressable>
                  }
                />
              </Animated.View>
            );
          })}
        </View>
      </ScrollView>
      <View style={[styles.cta, { bottom: G.ctaBottom + bottom }]}>
        <GradientButton title={busy ? 'Creating…' : 'Create Group'} labelVariant="20/bold" onPress={() => void create()} loading={busy} />
      </View>
      <AddMembersSheet
        visible={picking}
        initial={members}
        onClose={() => setPicking(false)}
        onDone={(ids) => {
          setMembers(ids);
          setPicking(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    height: 0,
    justifyContent: 'center',
    marginTop: metrics.addFriend.titleCenter - metrics.chats.headerCenter,
  },
  back: {
    position: 'absolute',
    left: metrics.frame.margin,
    top: -metrics.buttonMd.size / 2,
  },
  content: {
    paddingTop: G.labelTop,
    paddingHorizontal: metrics.frame.margin,
    paddingBottom: G.ctaBottom * 2 + metrics.sheet.buttons.height,
  },
  membersLabel: { marginTop: G.membersGap },
  add: {
    marginTop: G.addTop,
    height: G.addRow,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addLabel: { marginLeft: G.addGap },
  list: { marginTop: G.listGap, gap: metrics.addFriend.rowGap },
  cta: {
    position: 'absolute',
    left: metrics.frame.margin,
    right: metrics.frame.margin,
  },
});
