import * as Clipboard from 'expo-clipboard';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image } from 'expo-image';
import { AccessibilityInfo, Linking, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOutUp, LinearTransition } from 'react-native-reanimated';

import { OnlineDot, ONLINE_GREEN } from '@/components/ui/OnlineDot';
import { Rise, Swap } from '@/motion/kit';
import { usePresence } from '@/utils/presence';

import { AddMembersSheet } from '@/components/groups/AddMembersSheet';
import { useSettings } from '@/store/settings';
import { chatsHome } from '@/wegram/mode';
import { GroupAvatar } from '@/components/groups/GroupAvatar';
import { MemberRow, contactSubtitle } from '@/components/groups/MemberRow';
import { Icon } from '@/components/icons/Icon';
import { SettingDivider, SettingRow } from '@/components/settings/SettingRow';
import { Avatar } from '@/components/ui/Avatar';
import { IconButtonMd } from '@/components/ui/Buttons';
import { Gradient } from '@/components/ui/Gradient';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { goBack } from '@/utils/nav';
import { COMING_SOON, notice } from '@/utils/notice';
import { placeCall } from '@/calls/start';
import { leaveGroup, updateGroup } from '@/p2p/engine';
import { useReveal, useStoresHydrated } from '@/hooks/useHydrated';
import { useFrameInsets } from '@/hooks/useInsets';
import { ProfileSkeleton } from '@/components/motion/Skeleton';
import { useChats } from '@/store/chats';
import { useIdentity } from '@/store/identity';
import type { BubbleColor, Message } from '@/store/types';
import { hasLockMethod } from '@/auth/lock';
import { deleteImage, pickImage } from '@/utils/media';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { bubbleSwatches, radius, shadows, typography } from '@/theme/tokens';
import { formatPhoneDisplay } from '@/utils/format';

const I = metrics.info;
const EMPTY: Message[] = [];
const LINK = /https?:\/\/\S+/;
const LINK_ALL = /https?:\/\/\S+/g;
const MEDIA_LIST_MAX = 10;
const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? '';

/** Frames: Chats _ User Information / Chats _ Group Information. */
export default function InfoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, scheme } = useTheme();
  const { topShift } = useFrameInsets();
  const ready = useReveal(`info:${id}`);
  const hydrated = useStoresHydrated();
  const chat = useChats((s) => s.chats.find((c) => c.id === id));
  const presence = usePresence(chat);
  const chats = useChats((s) => s.chats);
  const messages = useChats((s) => s.messages[id] ?? EMPTY);
  const patchChat = useChats((s) => s.patchChat);
  const removeChat = useChats((s) => s.removeChat);
  const me = useIdentity((s) => s.identity);
  const [showMembers, setShowMembers] = useState(false);
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [palette, setPalette] = useState(false);
  const linkMsgs = useMemo(() => messages.filter((m) => m.kind !== 'text' || LINK.test(m.text ?? '')), [messages]);
  const links = linkMsgs.length;
  const showMedia = () => {
    const found = linkMsgs.flatMap((m) => (m.text ?? '').match(LINK_ALL) ?? []);
    if (!found.length) return notice(...COMING_SOON.mediaList);
    notice('Links in this chat', [...new Set(found)].slice(-MEDIA_LIST_MAX).reverse().join('\n'));
  };

  if (!chat || !ready) {
    if (!chat && hydrated) return <Redirect href={chatsHome()} />;
    return (
      <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
        <View style={[styles.header, { marginTop: metrics.page.headerTop + topShift }]}>
          <IconButtonMd icon="Outline_ArrowLeft" label="Back" onPress={() => goBack()} />
        </View>
        <ProfileSkeleton avatar={I.avatar} top={I.avatarTop} label="Loading contact info" />
      </View>
    );
  }
  const group = chat.kind === 'group';
  const isAdmin = group && chat.admin === me?.publicKey && !chat.left;
  const members = chat.members ?? [];
  const memberName = (pid: string) => (pid === me?.publicKey ? 'You' : (chats.find((c) => c.id === pid && c.kind !== 'group')?.name ?? chat.memberNames?.[pid] ?? pid.slice(0, 8)));

  const copyPhone = async () => {
    const value = chat.phone ? formatPhoneDisplay(chat.phone) : (chat.email ?? chat.peerId);
    await Clipboard.setStringAsync(value);
    setCopied(true);
    AccessibilityInfo.announceForAccessibility('Copied');
    setTimeout(() => setCopied(false), motion.toast);
  };
  const saveName = () => {
    if (renaming !== null && renaming.trim() && renaming.trim() !== chat.name) void updateGroup(chat.id, { name: renaming });
    setRenaming(null);
  };

  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <View style={[styles.header, { marginTop: metrics.page.headerTop + topShift }]}>
        <IconButtonMd icon="Outline_ArrowLeft" label="Back" onPress={() => goBack()} />
        <View style={layoutStyles.fill} />
        <IconButtonMd icon="Outline_Videocamera" label="Video call" shadow={false} bare onPress={() => void placeCall(chat.id, true)} />
        <View style={styles.gap} />
        <IconButtonMd icon="Outline_Phone" label="Voice call" shadow={false} bare onPress={() => void placeCall(chat.id, false)} />
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Rise from={0.88} dy={0} duration={300} style={styles.avatar}>
          {group ? (
            <Gradient kind="lightBlue" style={styles.groupCircle}>
              <Text variant="40/semiBold" color="onPrimary">
                {chat.name.slice(0, 1).toUpperCase()}
              </Text>
            </Gradient>
          ) : (
            <View>
              <Avatar avatar={chat.avatar} name={chat.name} size={I.avatar} />
              <OnlineDot on={presence.online} avatar={I.avatar} ring={colors.bg} dark={scheme === 'dark'} />
            </View>
          )}
        </Rise>

        {renaming !== null ? (
          <View style={styles.nameRow}>
            <TextInput
              value={renaming}
              onChangeText={setRenaming}
              onSubmitEditing={saveName}
              onBlur={saveName}
              autoFocus
              maxLength={64}
              accessibilityLabel="Group name"
              style={[typography['22/semiBold'], styles.nameInput, { color: colors.textPrimary, borderBottomColor: colors.accent }]}
            />
          </View>
        ) : (
          <View style={styles.nameRow}>
            <Text variant="22/semiBold" color="textTitle" numberOfLines={1} accessibilityRole="header" style={styles.name}>
              {chat.name}
            </Text>
            {isAdmin ? (
              <Pressable accessibilityLabel="Rename group" feedback="chip" hitSlop={8} onPress={() => setRenaming(chat.name)} style={styles.pen}>
                <Icon name="Outline_Pen" size={I.pen} color={colors.icon} />
              </Pressable>
            ) : null}
          </View>
        )}

        {!group ? (
          <Swap k={presence.online ? 'online' : presence.text} style={styles.presence}>
            <Text variant="14/regular" color="textMeta" align="center" numberOfLines={1} accessibilityLiveRegion="polite" style={presence.online ? { color: scheme === 'dark' ? ONLINE_GREEN.dark : ONLINE_GREEN.light } : null}>
              {presence.text}
            </Text>
          </Swap>
        ) : null}

        {group ? (
          <Text variant="18/regular" color="textTitle" align="center" style={styles.meta}>
            {members.length} Members
          </Text>
        ) : (
          <View style={styles.metaRow}>
            <Text variant="18/regular" color="textTitle" numberOfLines={1}>
              {chat.phone ? formatPhoneDisplay(chat.phone) : (chat.email ?? `${chat.peerId.slice(0, 8)}…${chat.peerId.slice(-4)}`)}
            </Text>
            <Pressable accessibilityLabel="Copy" feedback="chip" hitSlop={8} onPress={() => void copyPhone()} style={styles.pen}>
              <Animated.View key={copied ? 'ok' : 'copy'} entering={FadeIn.duration(motion.popup)}>
                <Icon name={copied ? 'Outline_CheckCircle' : 'Outline_Copy'} size={I.pen} color={copied ? colors.accent : colors.icon} />
              </Animated.View>
            </Pressable>
          </View>
        )}

        {group ? (
          <Pressable
            accessibilityLabel={showMembers ? 'Hide members' : 'See all members'}
            accessibilityState={{ expanded: showMembers }}
            haptic
            onPress={() => setShowMembers((v) => !v)}
            style={styles.membersBtnWrap}>
            <Gradient kind="lightBlue" style={styles.membersBtn}>
              <GroupAvatar group={chat} me={me?.publicKey} size={metrics.buttonMd.size} />
              <Text variant="18/semiBold" color="onPrimary" style={styles.membersLabel}>
                {showMembers ? 'Hide members' : 'See all members'}
              </Text>
              <View
                style={{
                  transform: [{ rotate: showMembers ? '90deg' : '0deg' }],
                }}>
                <Icon name="Outline_AltArrowRight" size={I.pen} color={colors.onPrimary} />
              </View>
            </Gradient>
          </Pressable>
        ) : null}

        {group && showMembers ? (
          <Animated.View entering={FadeInDown.duration(motion.bubble)} exiting={FadeOutUp.duration(motion.popup)} style={styles.members}>
            {members.map((pid) => {
              const contact = chats.find((c) => c.id === pid && c.kind !== 'group');
              return (
                <Animated.View key={pid} layout={LinearTransition.duration(motion.popup)}>
                  <MemberRow
                    name={memberName(pid)}
                    subtitle={pid === chat.admin ? 'Admin' : contact ? contactSubtitle(contact) : `${pid.slice(0, 8)}…${pid.slice(-4)}`}
                    avatar={contact?.avatar}
                    right={
                      isAdmin && pid !== me?.publicKey ? (
                        <Pressable
                          accessibilityLabel={`Remove ${memberName(pid)} from the group`}
                          feedback="chip"
                          hitSlop={10}
                          onPress={() =>
                            void updateGroup(chat.id, {
                              members: members.filter((m) => m !== pid),
                            })
                          }>
                          <View style={layoutStyles.cross}>
                            <Icon name="Custom_PlusThin" size={metrics.createGroup.remove} color={colors.removeIcon} />
                          </View>
                        </Pressable>
                      ) : null
                    }
                  />
                </Animated.View>
              );
            })}
            {isAdmin ? (
              <Pressable accessibilityLabel="Add members to group" haptic onPress={() => setAdding(true)} style={[styles.add, { backgroundColor: colors.addRowBg }]}>
                <Icon name="Custom_PlusThin" size={metrics.createGroup.addIcon} color={colors.addRowText} />
                <Text variant="18/medium" color="addRowText" style={styles.addLabel}>
                  Add members to group
                </Text>
              </Pressable>
            ) : null}
          </Animated.View>
        ) : null}

        <View style={styles.divider}>
          <SettingDivider i={0} />
        </View>
        <View style={styles.rows}>
          <SettingRow i={1}
            icon="Outline_GalleryEdit"
            label="Media, Links & Documents"
            onPress={showMedia}
            right={
              <Text variant="16/semiBold" style={styles.count}>
                {links}
              </Text>
            }
          />
          <SettingRow i={2}
            icon="Outline_VolumeLoud"
            label="Mute Notification"
            toggle={{
              value: !!chat.muted,
              onChange: (v) => patchChat(chat.id, { muted: v }),
            }}
          />
          <SettingRow i={3} icon="Outline_Bell" label="Custom Notification" onPress={() => router.push('/notifications')} />
          <SettingRow i={4}
            icon="Outline_ShieldUser"
            label="Protected Chat"
            hint="Opens security settings"
            toggle={{
              value: !!chat.protected,
              onChange: (v) => {
                // a chat can only be protected once a PIN or biometric unlock exists
                if (v && !hasLockMethod()) router.push('/security');
                else patchChat(chat.id, { protected: v });
              },
            }}
            onPress={() => router.push('/security')}
          />
          <SettingRow i={5}
            icon="Outline_Eye"
            label="Hide Chat"
            hint="Hidden chats only appear in search"
            toggle={{
              value: !!chat.hidden,
              onChange: (v) => patchChat(chat.id, { hidden: v }),
            }}
            onPress={() => patchChat(chat.id, { hidden: !chat.hidden })}
            chevron={false}
          />
          <SettingRow i={6}
            icon="Outline_EyeClosed"
            label="Hide Chat History"
            hint="Hides this chat's preview in the list"
            toggle={{
              value: !!chat.hideHistory,
              onChange: (v) => patchChat(chat.id, { hideHistory: v }),
            }}
            onPress={() => patchChat(chat.id, { hideHistory: !chat.hideHistory })}
            chevron={false}
          />
          {!group ? (
            <SettingRow i={7}
              icon="Outline_UsersGroupTwoRounded"
              label="Add To Group"
              onPress={() =>
                router.push({
                  pathname: '/create-group',
                  params: { member: chat.id },
                })
              }
            />
          ) : null}
          <View style={styles.colorWrap}>
            <SettingRow i={8}
              icon="Outline_Pallete2"
              label="Custom Color Chat"
              chevron={false}
              onPress={() => setPalette((v) => !v)}
              hint="Choose the colour of your messages"
              right={
                <View
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: chat.bubble ? bubbleSwatches[chat.bubble] : colors.bubbleOut,
                    },
                  ]}
                />
              }
            />
            {palette ? (
              <Animated.View entering={FadeInDown.duration(motion.popup)} exiting={FadeOutUp.duration(motion.popup)} style={styles.swatches} accessibilityRole="radiogroup">
                {(Object.keys(bubbleSwatches) as BubbleColor[]).map((k) => {
                  const on = (chat.bubble ?? 'blue') === k;
                  return (
                    <Pressable
                      key={k}
                      accessibilityLabel={`${k} messages`}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      feedback="chip"
                      onPress={() => {
                        patchChat(chat.id, {
                          bubble: k === 'blue' ? undefined : k,
                        });
                        setPalette(false);
                      }}
                      style={[
                        styles.swatchBig,
                        {
                          backgroundColor: bubbleSwatches[k],
                          borderColor: on ? colors.accent : colors.bg,
                        },
                      ]}
                    />
                  );
                })}
              </Animated.View>
            ) : null}
          </View>
          <SettingRow i={9}
            icon="Outline_GalleryEdit"
            label="Custom Background Chat"
            chevron={false}
            hint={chat.background ? 'Double tap to change; the cross removes it' : 'Pick a photo for this chat'}
            onPress={() => void pickImage('backgrounds', undefined, chat.background).then((uri) => uri && patchChat(chat.id, { background: uri }))}
            right={
              chat.background ? (
                <View style={styles.bgRight}>
                  <Pressable
                    accessibilityLabel="Remove background"
                    feedback="chip"
                    hitSlop={8}
                    onPress={() => {
                      deleteImage(chat.background ?? '', 'backgrounds');
                      patchChat(chat.id, { background: undefined });
                    }}>
                    <View style={layoutStyles.cross}>
                      <Icon name="Custom_PlusThin" size={I.pen} color={colors.removeIcon} />
                    </View>
                  </Pressable>
                  <Image source={{ uri: chat.background }} style={styles.swatch} />
                </View>
              ) : (
                <View style={[styles.swatch, { backgroundColor: colors.chatBg }]} />
              )
            }
          />
          {group ? (
            chat.left ? (
              <SettingRow i={10}
                icon="Outline_TrashBinMinimalistic2"
                label="Delete Group"
                danger
                onPress={() => {
                  removeChat(chat.id);
                  router.navigate(useSettings.getState().appMode === 'wegram' ? '/wegram/chats' : '/groups');
                }}
              />
            ) : (
              <SettingRow i={11}
                icon="Outline_Logout3"
                label="Leave Group"
                danger
                onPress={() => {
                  void leaveGroup(chat.id);
                  goBack();
                }}
              />
            )
          ) : (
            <>
              {SUPPORT_EMAIL ? (
                <SettingRow i={12}
                  icon="Outline_DangerCircle"
                  label="Report"
                  danger
                  onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Report Veilchat user ${chat.peerId}`)}`)}
                />
              ) : null}
              <SettingRow i={13} icon="Outline_ForbiddenCircle" label={chat.blocked ? 'Unblock' : 'Block'} danger onPress={() => patchChat(chat.id, { blocked: !chat.blocked })} />
              <SettingRow i={14}
                icon="Outline_TrashBinMinimalistic2"
                label="Delete Chat"
                danger
                onPress={() => {
                  removeChat(chat.id);
                  router.navigate(chatsHome());
                }}
              />
            </>
          )}
        </View>
      </ScrollView>
      {group ? (
        <AddMembersSheet
          visible={adding}
          initial={members.filter((m) => m !== me?.publicKey)}
          onClose={() => setAdding(false)}
          onDone={(ids) => {
            setAdding(false);
            void updateGroup(chat.id, { members: ids });
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    marginHorizontal: metrics.frame.margin,
    height: metrics.buttonMd.size,
    flexDirection: 'row',
    alignItems: 'center',
  },
  gap: { width: metrics.conversation.contactGap },
  content: { paddingTop: I.avatarTop, paddingBottom: metrics.page.bottomPad },
  avatar: { alignSelf: 'center' },
  groupCircle: {
    width: I.avatar,
    height: I.avatar,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: {
    marginTop: I.nameGap,
    marginHorizontal: metrics.frame.margin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { flexShrink: 1 },
  presence: { marginTop: 2, minHeight: 18, alignSelf: 'center' },
  nameInput: {
    minWidth: I.avatar,
    textAlign: 'center',
    borderBottomWidth: metrics.auth.input.underline,
    padding: 0,
    outlineWidth: 0,
  },
  pen: { marginLeft: I.penGap },
  meta: { marginTop: I.metaGap },
  metaRow: {
    marginTop: I.metaGap,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: metrics.frame.margin,
  },
  membersBtnWrap: {
    marginTop: I.buttonTop,
    marginHorizontal: metrics.frame.margin,
    borderRadius: radius.md,
    boxShadow: shadows.s1,
  },
  membersBtn: {
    height: I.button,
    borderRadius: radius.md,
    paddingHorizontal: I.buttonPadX,
    flexDirection: 'row',
    alignItems: 'center',
  },
  membersLabel: { flex: 1, marginLeft: I.buttonPadX },
  members: {
    marginTop: I.buttonTop,
    marginHorizontal: metrics.frame.margin,
    gap: metrics.addFriend.rowGap,
  },
  add: {
    height: metrics.createGroup.addRow,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addLabel: { marginLeft: metrics.createGroup.addGap },
  divider: { marginTop: I.dividerGap },
  rows: { marginTop: I.rowsGap, gap: metrics.settings.gap },
  count: { marginRight: metrics.settings.labelGap },
  swatch: { width: I.swatch, height: I.swatch, borderRadius: radius.sm / 2 },
  colorWrap: { gap: metrics.settings.gap },
  swatches: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: metrics.settings.labelGap,
    marginHorizontal: metrics.frame.margin,
  },
  swatchBig: {
    width: I.swatch * 1.5,
    height: I.swatch * 1.5,
    borderRadius: radius.full,
    borderWidth: metrics.switch.pad / 2 + 1,
  },
  bgRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: metrics.settings.labelGap,
  },
});
