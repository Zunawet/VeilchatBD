/**
 * Veilgram building blocks (Telegram iOS look from the Figma frames): nav bar, search field, grouped
 * sections + rows with coloured icon tiles, iOS switch, gradient avatars, badges.
 */
import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance, type GestureResponderEvent, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { OnlineDot } from '@/components/ui/OnlineDot';
import { useSvgId } from '@/hooks/useSvgId';
import { useSettings } from '@/store/settings';
import { Bump, EASE, Presence, Rise, Swap } from '@/motion/kit';
import { avatars, type AvatarKey } from '@/theme/assets';
import { WgIcon, type WgIconName } from '@/wegram/Icon';
import { avatarGradient, F, useWg, type WgColors } from '@/wegram/theme';

export const HAIR = StyleSheet.hairlineWidth;

/** status-bar space above a Veilgram nav bar (web preview: the device frame's 44 pt status bar) */
export function useTopInset() {
  const insets = useSafeAreaInsets();
  return Platform.OS === 'web' ? Math.max(insets.top, 44) : insets.top;
}

/* ------------------------------------------------------------------ text */

type TProps = { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number; color?: string; size?: number; weight?: keyof typeof F; align?: TextStyle['textAlign']; accessibilityRole?: 'header' | 'text' };
export function T({ children, style, numberOfLines, color, size = 17, weight = 'regular', align, accessibilityRole }: TProps) {
  const c = useWg();
  return (
    <Text accessibilityRole={accessibilityRole} numberOfLines={numberOfLines} style={[{ fontFamily: F[weight], fontSize: size, lineHeight: Math.round(size * 1.28), color: color ?? c.text, textAlign: align }, style]}>
      {children}
    </Text>
  );
}

/* ------------------------------------------------------------------ pressables */

type PressProps = {
  onPress?: () => void;
  onLongPress?: (e: GestureResponderEvent) => void;
  accessibilityLabel: string;
  accessibilityRole?: 'button' | 'link' | 'tab' | 'switch' | 'menuitem' | 'radio';
  accessibilityState?: { selected?: boolean; checked?: boolean; disabled?: boolean };
  style?: StyleProp<ViewStyle>;
  /** background while pressed (rows); omit = fade (buttons) */
  highlight?: string;
  disabled?: boolean;
  hitSlop?: number;
  children: ReactNode;
  testID?: string;
};
const APress = Animated.createAnimatedComponent(Pressable);

/**
 * Telegram-style press: the highlight appears instantly on touch and fades out on release (cells);
 * icon/text buttons dim and ease back. Highlight is an absolute layer, so it never touches layout.
 */
export function Tap({ onPress, onLongPress, accessibilityLabel, accessibilityRole = 'button', accessibilityState, style, highlight, disabled, hitSlop, children, testID }: PressProps) {
  const p = useSharedValue(0);
  const dim = useAnimatedStyle(() => ({ opacity: highlight ? (disabled ? 0.4 : 1) : (disabled ? 0.4 : 1) - p.value * 0.55 }));
  const layer = useAnimatedStyle(() => ({ opacity: p.value }));
  return (
    <APress
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => p.set(withTiming(1, { duration: 40 }))}
      onPressOut={() => p.set(withTiming(0, { duration: 260 }))}
      delayLongPress={380}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled: !!disabled, ...accessibilityState }}
      style={[style, dim]}>
      {highlight ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: highlight }, layer]} /> : null}
      {children}
    </APress>
  );
}

/* ------------------------------------------------------------------ nav bar */

export type NavAction = { label?: string; icon?: WgIconName; onPress: () => void; a11y?: string; bold?: boolean; disabled?: boolean };

function NavButton({ a, side }: { a: NavAction; side: 'left' | 'right' }) {
  const c = useWg();
  return (
    <Tap accessibilityLabel={a.a11y ?? a.label ?? a.icon ?? ''} onPress={a.onPress} disabled={a.disabled} hitSlop={8} style={[styles.navBtn, side === 'right' ? styles.navBtnRight : null]}>
      {a.icon ? <WgIcon name={a.icon} size={a.icon === 'back' ? 26 : 24} color={c.accent} width={a.icon === 'back' ? 2.4 : 1.8} /> : null}
      {a.label ? <T color={c.accent} weight={a.bold ? 'semi' : 'regular'} style={a.icon === 'back' ? styles.backLabel : null}>{a.label}</T> : null}
    </Tap>
  );
}

export function NavBar({ title, subtitle, left, right, center, plain, children }: { title?: string; subtitle?: string; left?: NavAction; right?: NavAction | ReactNode; center?: ReactNode; plain?: boolean; children?: ReactNode }) {
  const c = useWg();
  const top = useTopInset();
  const rightNode = right && typeof right === 'object' && 'onPress' in right ? <NavButton a={right as NavAction} side="right" /> : (right as ReactNode);
  return (
    <View style={[{ paddingTop: top, backgroundColor: plain ? 'transparent' : c.bar, borderBottomColor: c.barBorder, borderBottomWidth: plain ? 0 : HAIR }]}>
      <View style={styles.nav}>
        <View style={styles.navSide} pointerEvents="box-none">{left ? <NavButton a={left} side="left" /> : null}</View>
        <View style={styles.navCenter} pointerEvents="box-none">
          {center ?? (
            <>
              {title ? (
                <Swap k={title} style={styles.navTitle}>
                  <T weight="semi" numberOfLines={1} accessibilityRole="header">{title}</T>
                </Swap>
              ) : null}
              {subtitle ? (
                <Swap k={subtitle} style={styles.navTitle}>
                  <T size={13} color={c.textSecondary} numberOfLines={1}>{subtitle}</T>
                </Swap>
              ) : null}
            </>
          )}
        </View>
        <View style={[styles.navSide, styles.navSideRight]} pointerEvents="box-none">{rightNode}</View>
      </View>
      {children}
    </View>
  );
}

/* ------------------------------------------------------------------ search */

export function SearchField({ value, onChangeText, placeholder = 'Search', onFocus, autoFocus, noCancel }: { value: string; onChangeText: (v: string) => void; placeholder?: string; onFocus?: () => void; autoFocus?: boolean; /** screens whose nav bar already has Cancel */ noCancel?: boolean }) {
  const c = useWg();
  const ref = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(!!autoFocus);
  const open = !noCancel && (focused || !!value);
  // iOS search: field shrinks and "Cancel" slides in while searching
  const p = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    p.set(withTiming(open ? 1 : 0, { duration: 240, easing: EASE }));
  }, [open, p]);
  const cancel = useAnimatedStyle(() => ({ width: p.value * 66, opacity: p.value, transform: [{ translateX: (1 - p.value) * 20 }] }));
  const glass = useAnimatedStyle(() => ({ transform: [{ scale: 1 - p.value * 0.06 }] }));
  return (
    <View style={styles.searchRow}>
      <View style={[styles.search, { backgroundColor: c.scheme === 'dark' ? '#1C1C1E' : c.searchBg }]}>
        <Animated.View style={glass}>
          <WgIcon name="search" size={17} color={c.searchText} width={2} />
        </Animated.View>
        <TextInput
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => {
            setFocused(true);
            onFocus?.();
          }}
          onBlur={() => setFocused(false)}
          autoFocus={autoFocus}
          placeholder={placeholder}
          placeholderTextColor={c.searchText}
          accessibilityLabel={placeholder}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.searchInput, { color: c.text }]}
        />
        <Presence show={!!value} from={0.3}>
          <Tap accessibilityLabel="Clear search" onPress={() => onChangeText('')} hitSlop={8} style={[styles.clear, { backgroundColor: c.searchText }]}>
            <WgIcon name="close" size={10} color={c.scheme === 'dark' ? '#1C1C1E' : '#FFFFFF'} width={3} />
          </Tap>
        </Presence>
      </View>
      <Animated.View style={[styles.cancelWrap, cancel]} pointerEvents={open ? 'auto' : 'none'}>
        <Tap
          accessibilityLabel="Cancel search"
          onPress={() => {
            onChangeText('');
            ref.current?.blur();
            setFocused(false);
          }}
          style={styles.cancel}>
          <T color={c.accent} numberOfLines={1}>Cancel</T>
        </Tap>
      </Animated.View>
    </View>
  );
}

/* ------------------------------------------------------------------ grouped lists */

export function Section({ header, footer, children, style, i }: { header?: string; footer?: string; children: ReactNode; style?: StyleProp<ViewStyle>; /** staggered rise-in on mount */ i?: number }) {
  const c = useWg();
  const body = (
    <View style={[styles.section, style]}>
      {header ? <T size={13} color={c.textTertiary} style={styles.sectionHeader}>{header.toUpperCase()}</T> : null}
      <View style={[styles.sectionBody, { backgroundColor: c.cell, borderColor: c.sep }]}>{children}</View>
      {footer ? <T size={13} color={c.textTertiary} style={styles.sectionFooter}>{footer}</T> : null}
    </View>
  );
  return i === undefined ? body : <Rise i={i} dy={12}>{body}</Rise>;
}

export function Tile({ name, color, size = 29 }: { name: WgIconName; color: string; size?: number }) {
  return (
    <View style={[styles.tile, { width: size, height: size, backgroundColor: color }]}>
      <WgIcon name={name} size={size * 0.68} color="#FFFFFF" width={1.9} />
    </View>
  );
}

export type RowProps = {
  label: string;
  subtitle?: string;
  value?: string;
  tile?: { name: WgIconName; color: string };
  icon?: WgIconName;
  left?: ReactNode;
  chevron?: boolean;
  check?: boolean;
  badge?: number;
  onPress?: () => void;
  onLongPress?: () => void;
  toggle?: { value: boolean; onChange: (v: boolean) => void; disabled?: boolean };
  tone?: 'normal' | 'accent' | 'danger';
  center?: boolean;
  last?: boolean;
  a11y?: string;
  testID?: string;
};

export function Row({ label, subtitle, value, tile, icon, left, chevron, check, badge, onPress, onLongPress, toggle, tone = 'normal', center, last, a11y, testID }: RowProps) {
  const c = useWg();
  const color = tone === 'danger' ? c.red : tone === 'accent' ? c.accent : c.text;
  const indent = tile || left ? 59 : icon ? 54 : 16;
  const body = (
    <View style={[styles.row, center ? styles.rowCenter : null]}>
      {tile ? <View style={styles.rowLead}><Tile name={tile.name} color={tile.color} /></View> : null}
      {icon ? <View style={styles.rowLeadIcon}><WgIcon name={icon} size={26} color={tone === 'normal' ? c.accent : color} /></View> : null}
      {left ? <View style={styles.rowLead}>{left}</View> : null}
      <View style={[styles.rowText, center ? styles.rowTextCenter : null]}>
        <T color={color} numberOfLines={1} align={center ? 'center' : undefined}>{label}</T>
        {subtitle ? <T size={13} color={c.textSecondary} numberOfLines={2}>{subtitle}</T> : null}
      </View>
      {value ? <T color={c.textSecondary} numberOfLines={1} style={styles.rowValue}>{value}</T> : null}
      {badge ? <Badge n={badge} /> : null}
      {check ? (
        <Rise from={0.3} dy={0} duration={220}>
          <WgIcon name="check" size={20} color={c.accent} width={2.2} />
        </Rise>
      ) : null}
      {toggle ? <IosSwitch value={toggle.value} onChange={toggle.onChange} label={label} disabled={toggle.disabled} /> : null}
      {chevron ? <WgIcon name="chevronRight" size={16} color={c.scheme === 'dark' ? '#5A5A5E' : '#C4C4C7'} width={2.4} /> : null}
      {!last ? <View style={[styles.rowSep, { left: indent, backgroundColor: c.sep }]} /> : null}
    </View>
  );
  if (!onPress) return <View accessible={!!toggle ? false : undefined} testID={testID}>{body}</View>;
  return (
    <Tap testID={testID} accessibilityLabel={a11y ?? (value ? `${label}, ${value}` : label)} accessibilityRole={check !== undefined ? 'radio' : 'button'} accessibilityState={check !== undefined ? { checked: !!check } : undefined} onPress={onPress} onLongPress={onLongPress} highlight={c.cellPressed}>
      {body}
    </Tap>
  );
}

/* ------------------------------------------------------------------ switch (iOS) */

export function IosSwitch({ value, onChange, label, disabled }: { value: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  const c = useWg();
  const on = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    on.set(withTiming(value ? 1 : 0, { duration: 180 }));
  }, [value, on]);
  const off = c.switchOff;
  const green = c.green;
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(on.value, [0, 1], [off, green]) }));
  // iOS: the knob stretches toward the travel direction while the finger is down
  const hold = useSharedValue(0);
  const knob = useAnimatedStyle(() => ({ width: 27 + hold.value * 6, transform: [{ translateX: on.value * (20 - hold.value * 6) }] }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      onPress={() => onChange(!value)}
      onPressIn={() => hold.set(withTiming(1, { duration: 140 }))}
      onPressOut={() => hold.set(withTiming(0, { duration: 200 }))}
      disabled={disabled}
      hitSlop={6}
      style={disabled ? { opacity: 0.4 } : null}>
      <Animated.View style={[styles.switch, track]}>
        <Animated.View style={[styles.knob, knob]} />
      </Animated.View>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ avatar + badge */

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .map((p) => (/^\p{L}/u.test(p) ? p[0] : ''))
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function WgAvatar({ id, name, size, avatar, uri, saved, online, group }: { id: string; name: string; size: number; avatar?: AvatarKey; uri?: string; saved?: boolean; online?: boolean; group?: boolean }) {
  const c = useWg();
  const gid = useSvgId('wgav');
  const [top, bottom] = saved ? ['#72D5FD', '#2A9EF1'] : avatarGradient(id);
  const initials = initialsOf(name);
  // Privacy → "Last Seen & Online" off hides everyone's status (Telegram rule)
  const share = useSettings((s) => s.showOnline);
  return (
    <View style={{ width: size, height: size }}>
      {uri || avatar ? (
        <Image source={uri ? { uri } : avatars[avatar as AvatarKey]} transition={220} style={{ width: size, height: size, borderRadius: size / 2 }} accessibilityIgnoresInvertColors />
      ) : (
        <>
          <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={top} />
                <Stop offset="1" stopColor={bottom} />
              </LinearGradient>
            </Defs>
            <Rect width={size} height={size} rx={size / 2} fill={`url(#${gid})`} />
          </Svg>
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            {saved ? (
              <WgIcon name="bookmark" size={size * 0.46} color="#FFFFFF" />
            ) : initials ? (
              <Text style={{ color: '#FFFFFF', fontFamily: F.semi, fontSize: size * 0.4, lineHeight: size * 0.5 }}>{initials}</Text>
            ) : (
              <WgIcon name={group ? 'newGroup' : 'user'} size={size * 0.5} color="#FFFFFF" width={2} />
            )}
          </View>
        </>
      )}
      {online !== undefined ? <OnlineDot on={online && share} avatar={size} ring={c.list} dark={c.scheme === 'dark'} /> : null}
    </View>
  );
}

export function Badge({ n, muted, dot }: { n: number; muted?: boolean; dot?: boolean }) {
  const c = useWg();
  if (dot) return <View style={[styles.badgeDot, { backgroundColor: muted ? c.badgeMuted : c.accent }]} />;
  return (
    <Bump value={n} to={1.18}>
      <View style={[styles.badge, { backgroundColor: muted ? c.badgeMuted : c.accent }]}>
        <Text style={styles.badgeText}>{n > 999 ? '999+' : n}</Text>
      </View>
    </Bump>
  );
}

/** Screen root with the grouped/list background. */
export function Screen({ children, list, style }: { children: ReactNode; list?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useWg();
  return <View style={[styles.fill, { backgroundColor: list ? c.list : c.bg }, style]}>{children}</View>;
}

export function EmptyState({ icon, title, text, children }: { icon: WgIconName; title: string; text: string; children?: ReactNode }) {
  const c = useWg();
  return (
    <View style={styles.empty}>
      <Rise from={0.7} dy={0} duration={380}>
        <View style={[styles.emptyArt, { backgroundColor: c.scheme === 'dark' ? '#1C1C1D' : '#EAF3FF' }]}>
          <Rise from={0.6} dy={0} delay={140} duration={360}>
            <WgIcon name={icon} size={44} color={c.accent} width={1.4} />
          </Rise>
        </View>
      </Rise>
      <Rise i={2} dy={10} style={styles.emptyBlock}>
        <T size={20} weight="semi" align="center">{title}</T>
      </Rise>
      <Rise i={3} dy={10} style={styles.emptyBlock}>
        <T size={15} color={c.textSecondary} align="center" style={styles.emptyText}>{text}</T>
      </Rise>
      {children ? <Rise i={5} dy={12} style={styles.emptyBlock}>{children}</Rise> : null}
    </View>
  );
}

export function PillButton({ label, onPress, c }: { label: string; onPress: () => void; c: WgColors }) {
  return (
    <Tap accessibilityLabel={label} onPress={onPress} style={[styles.pill, { backgroundColor: c.accent }]}>
      <T color="#FFFFFF" weight="semi" size={16}>{label}</T>
    </Tap>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  nav: { height: 44, flexDirection: 'row', alignItems: 'center' },
  navSide: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, zIndex: 2 },
  navSideRight: { justifyContent: 'flex-end' },
  navCenter: { position: 'absolute', left: 90, right: 90, alignItems: 'center', justifyContent: 'center' },
  navBtn: { flexDirection: 'row', alignItems: 'center', minHeight: 40, paddingHorizontal: 4 },
  navBtnRight: { paddingHorizontal: 6 },
  backLabel: { marginLeft: -4 },
  navTitle: { alignItems: 'center', maxWidth: '100%' },
  searchRow: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 8, marginVertical: 8 },
  cancelWrap: { overflow: 'hidden', height: 36, justifyContent: 'center' },
  cancel: { paddingLeft: 10, height: 36, justifyContent: 'center', width: 66 },
  search: { flex: 1, height: 36, borderRadius: 10, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 6 },
  searchInput: { flex: 1, fontFamily: F.regular, fontSize: 17, paddingVertical: 0, height: 36 },
  clear: { width: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: 35 },
  sectionHeader: { paddingHorizontal: 16, paddingBottom: 7 },
  sectionFooter: { paddingHorizontal: 16, paddingTop: 7 },
  sectionBody: { borderTopWidth: HAIR, borderBottomWidth: HAIR },
  tile: { borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingRight: 16, paddingLeft: 16, gap: 8, paddingVertical: 6 },
  rowCenter: { justifyContent: 'center' },
  rowLead: { marginRight: 6 },
  rowLeadIcon: { marginRight: 4, width: 30, alignItems: 'center' },
  rowText: { flex: 1, minWidth: 0 },
  rowTextCenter: { alignItems: 'center' },
  rowValue: { maxWidth: '55%' },
  rowSep: { position: 'absolute', right: 0, bottom: 0, height: HAIR },
  switch: { width: 51, height: 31, borderRadius: 16, padding: 2 },
  knob: { width: 27, height: 27, borderRadius: 14, backgroundColor: '#FFFFFF', boxShadow: '0px 2px 4px rgba(0,0,0,0.18)' },
  badge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#FFFFFF', fontFamily: F.medium, fontSize: 14, lineHeight: 18 },
  badgeDot: { width: 10, height: 10, borderRadius: 5 },
  emptyBlock: { alignSelf: 'stretch', alignItems: 'center' },
  empty: { alignItems: 'center', paddingHorizontal: 40, paddingTop: 70, gap: 8 },
  emptyArt: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyText: { marginBottom: 16 },
  pill: { height: 46, borderRadius: 12, paddingHorizontal: 28, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
});
