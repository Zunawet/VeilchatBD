/**
 * Veilgram — Telegram-style colour roles.
 *
 * Source: Figma "Telegram UI Screens (Community)" iexDFkQQPs95e4N2yPcFnN (page 0:3506), measured from
 * exported frames: Classic theme (light, accent #007AFF, switch #77D572) and Dark theme (bg #000000,
 * cells/bars #1C1C1D, secondary #8E8E93, chat bubbles #262628 / #313131, missed-call red #EB5545).
 */
import { useMemo } from 'react';

import { useTheme } from '@/theme/ThemeProvider';
import { useWegram, type WgAccent } from '@/wegram/store';

export type WgColors = {
  scheme: 'light' | 'dark';
  /** grouped (settings) background */
  bg: string;
  /** plain list background (chats / contacts) */
  list: string;
  cell: string;
  cellPressed: string;
  bar: string;
  barBorder: string;
  sep: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentText: string;
  link: string;
  green: string;
  red: string;
  switchOff: string;
  searchBg: string;
  searchText: string;
  badgeMuted: string;
  tabInactive: string;
  /** conversation */
  inBubble: string;
  outBubble: string;
  inText: string;
  outText: string;
  inMeta: string;
  outMeta: string;
  outTick: string;
  inputBar: string;
  inputField: string;
  inputBorder: string;
  datePill: string;
  datePillText: string;
  /** swipe actions (Figma Chats frame) */
  swipeMute: string;
  swipeDelete: string;
  swipeArchive: string;
  swipeUnread: string;
  swipePin: string;
  scrim: string;
  menuBg: string;
  menuSep: string;
  /** chat-list read ticks */
  listTick: string;
};

export const WG_ACCENTS: Record<WgAccent, { light: string; dark: string; label: string }> = {
  blue: { light: '#007AFF', dark: '#3E88F7', label: 'Blue' },
  cyan: { light: '#2AABEE', dark: '#2AABEE', label: 'Telegram' },
  violet: { light: '#7E5FE5', dark: '#9A82F0', label: 'Violet' },
  pink: { light: '#E85DA2', dark: '#EF73B2', label: 'Pink' },
  orange: { light: '#F28C1C', dark: '#F5A13A', label: 'Orange' },
  green: { light: '#2FB45F', dark: '#47C06F', label: 'Green' },
};

const light = (accent: string): WgColors => ({
  scheme: 'light',
  bg: '#EFEFF4',
  list: '#FFFFFF',
  cell: '#FFFFFF',
  cellPressed: '#E5E5EA',
  bar: '#F7F7F7',
  barBorder: '#B2B2B2',
  sep: '#C8C7CC',
  text: '#000000',
  textSecondary: '#8E8E93',
  textTertiary: '#6D6D72',
  accent,
  accentText: '#FFFFFF',
  link: accent,
  green: '#34C759',
  red: '#FF3B30',
  switchOff: '#E9E9EA',
  searchBg: '#E9E9EB',
  searchText: '#8E8E93',
  badgeMuted: '#B6B6BB',
  tabInactive: '#999999',
  inBubble: '#FFFFFF',
  outBubble: '#E1FFC7',
  inText: '#000000',
  outText: '#000000',
  inMeta: '#A1AAB3',
  outMeta: '#5DC452',
  outTick: '#4FAE4E',
  inputBar: '#F7F7F7',
  inputField: '#FFFFFF',
  inputBorder: '#D7D7DB',
  datePill: 'rgba(110,130,110,0.42)',
  datePillText: '#FFFFFF',
  swipeMute: '#FF9500',
  swipeDelete: '#FF3B30',
  swipeArchive: '#C7C7CC',
  swipeUnread: '#007AFF',
  swipePin: '#34C759',
  scrim: 'rgba(0,0,0,0.25)',
  menuBg: 'rgba(250,250,250,0.98)',
  menuSep: '#D9D9DE',
  listTick: '#21C004',
});

const dark = (accent: string): WgColors => ({
  scheme: 'dark',
  bg: '#000000',
  list: '#000000',
  cell: '#1C1C1D',
  cellPressed: '#2C2C2E',
  bar: '#1C1C1D',
  barBorder: '#3D3D40',
  sep: '#3D3D40',
  text: '#FFFFFF',
  textSecondary: '#8E8E93',
  textTertiary: '#8E8E93',
  accent,
  accentText: '#FFFFFF',
  link: accent,
  green: '#77D572',
  red: '#EB5545',
  switchOff: '#39393D',
  searchBg: '#1C1C1E',
  searchText: '#8E8E93',
  badgeMuted: '#444446',
  tabInactive: '#828283',
  inBubble: '#262628',
  outBubble: '#313131',
  inText: '#FFFFFF',
  outText: '#FFFFFF',
  inMeta: '#8E8E93',
  outMeta: '#8E8E93',
  outTick: accent,
  inputBar: '#1C1C1D',
  inputField: '#060606',
  inputBorder: '#3A3A3C',
  datePill: 'rgba(28,28,29,0.85)',
  datePillText: '#FFFFFF',
  swipeMute: '#F09A37',
  swipeDelete: '#EB5545',
  swipeArchive: '#666666',
  swipeUnread: '#3E88F7',
  swipePin: '#47A84F',
  scrim: 'rgba(0,0,0,0.55)',
  menuBg: 'rgba(37,37,39,0.98)',
  menuSep: '#3A3A3C',
  listTick: '#8E8E93',
});

export function useWg(): WgColors {
  const { scheme } = useTheme();
  const accentKey = useWegram((s) => s.accent);
  return useMemo(() => {
    const a = WG_ACCENTS[accentKey] ?? WG_ACCENTS.blue;
    return scheme === 'dark' ? dark(a.dark) : light(a.light);
  }, [scheme, accentKey]);
}

/** Telegram avatar gradients (top → bottom), picked from the peer id. */
export const AVATAR_GRADIENTS: [string, string][] = [
  ['#FF885E', '#FF516A'],
  ['#FFCD6A', '#FFA85C'],
  ['#82B1FF', '#665FFF'],
  ['#A0DE7E', '#54CB68'],
  ['#53EDD6', '#28C9B7'],
  ['#72D5FD', '#2A9EF1'],
  ['#E0A2F3', '#D669ED'],
];

export function avatarGradient(id: string): [string, string] {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return AVATAR_GRADIENTS[Math.abs(h) % AVATAR_GRADIENTS.length];
}

/** Settings-row icon tiles (Figma Settings frame). */
export const TILE = {
  red: '#FF3B30',
  orange: '#FF9500',
  yellow: '#FFCC00',
  green: '#34C759',
  teal: '#5AC8FA',
  blue: '#007AFF',
  indigo: '#5856D6',
  gray: '#8E8E93',
  pink: '#FF2D55',
  cyan: '#30A9DD',
} as const;

/** Text sizes (Appearance → Text Size: 5 steps, 17 = default). */
export const TEXT_SIZES = [14, 15.5, 17, 18.5, 20] as const;

export const F = {
  regular: 'Roboto_400Regular',
  medium: 'Roboto_500Medium',
  semi: 'Roboto_600SemiBold',
  bold: 'Roboto_700Bold',
} as const;
