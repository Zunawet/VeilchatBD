/** Raster assets exported 1:1 from Figma layers by design/export_asset.py (@1x/@2x/@3x). */
import type { ImageSource } from 'expo-image';

import type { Scheme } from '@/theme/ThemeProvider';

type Themed = Record<Scheme, ImageSource | number>;

/** Setting PIN Security _ Done illustration (cropped from the frame at 1×; replace with the Figma export when available) */
export const congrats = require('../../assets/figma/brand/congrats.png');

export const brand = {
  logoMark: {
    light: require('../../assets/figma/brand/logo-mark-light.png'),
    dark: require('../../assets/figma/brand/logo-mark-dark.png'),
  } satisfies Themed,
  chatRound: {
    light: require('../../assets/figma/brand/chat-round-light.png'),
    dark: require('../../assets/figma/brand/chat-round-dark.png'),
  } satisfies Themed,
};

export const introImages: { source: Themed; width: number; height: number }[] = [
  {
    source: {
      light: require('../../assets/figma/intro/intro-1-light.png'),
      dark: require('../../assets/figma/intro/intro-1-dark.png'),
    },
    width: 289.27,
    height: 140,
  },
  {
    source: {
      light: require('../../assets/figma/intro/intro-2-light.png'),
      dark: require('../../assets/figma/intro/intro-2-dark.png'),
    },
    width: 189.18,
    height: 140,
  },
  {
    source: {
      light: require('../../assets/figma/intro/intro-3-light.png'),
      dark: require('../../assets/figma/intro/intro-3-dark.png'),
    },
    width: 154.4,
    height: 140,
  },
  {
    source: {
      light: require('../../assets/figma/intro/intro-4-light.png'),
      dark: require('../../assets/figma/intro/intro-4-dark.png'),
    },
    width: 218.25,
    height: 140,
  },
];

export const flags = {
  uk: require('../../assets/figma/flags/uk.png'),
};

export const avatars = {
  davidWayne: require('../../assets/figma/avatars/david-wayne.jpg'),
  edwardDavidson: require('../../assets/figma/avatars/edward-davidson.jpg'),
  angelaKelly: require('../../assets/figma/avatars/angela-kelly.jpg'),
  jeanDare: require('../../assets/figma/avatars/jean-dare.jpg'),
  dennisBorer: require('../../assets/figma/avatars/dennis-borer.jpg'),
  caylaRath: require('../../assets/figma/avatars/cayla-rath.jpg'),
  erinTurcotte: require('../../assets/figma/avatars/erin-turcotte.jpg'),
  rodolfoWalter: require('../../assets/figma/avatars/rodolfo-walter.jpg'),
} as const;

export type AvatarKey = keyof typeof avatars;

/** Invite Friends_2 share tiles (60 × 60, artwork includes the rounded tile) */
export const socialTiles = {
  twitter: require('../../assets/figma/social/twitter.png'),
  facebook: require('../../assets/figma/social/facebook.png'),
  messenger: require('../../assets/figma/social/messenger.png'),
  discord: require('../../assets/figma/social/discord.png'),
  skype: require('../../assets/figma/social/skype.png'),
  telegram: require('../../assets/figma/social/telegram.png'),
  wechat: require('../../assets/figma/social/wechat.png'),
  whatsapp: require('../../assets/figma/social/whatsapp.png'),
} as const;
