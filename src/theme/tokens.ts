/**
 * E-Chat design tokens — single source of truth.
 *
 * Source: Figma file UvJzHRGoMzzKVqVsnHjNF8 ("Chatting App UI Kit Design | E-Chat")
 *   - Colors      → 🌸 Component / "Color System"            (node 19:1476)
 *   - Gradients   → styles "Gradient Blue" (19:3763), "Gradient Light Blue" (18:440)
 *   - Typography  → 🌸 Component / "Typography"              (node 19:3172)
 *   - Radius/Space→ 🌸 Component / "Border Radius & Spacing" (node 19:2854)
 *   - Shadows     → 🌸 Component / "Box Shadow"              (node 19:3895, effect styles 19:3918–19:3923)
 *   - Frame       → screen frames 393 × 852, 4-col grid, 24 gutter / 24 margin, radius 12
 *
 * Do NOT add values here that are not in Figma. Do NOT hardcode values in components.
 */

export const palette = {
  blue: {
    50: '#E8F0F9',
    100: '#B6CFEB',
    200: '#93B8E2',
    300: '#6298D5',
    400: '#4484CD',
    500: '#1565C0',
    600: '#135CAF',
    700: '#0F4888',
    800: '#0C386A',
    900: '#092A51',
  },
  lightBlue: {
    50: '#ECF9FF',
    100: '#C4EDFF',
    200: '#A7E4FF',
    300: '#7FD7FF',
    400: '#66D0FF',
    500: '#40C4FF',
    600: '#3AB2E8',
    700: '#2D8BB5',
    800: '#236C8C',
    900: '#1B526B',
  },
  red: {
    50: '#FEECEB',
    100: '#FCC5C1',
    200: '#FAA9A3',
    300: '#F88178',
    400: '#F6695E',
    500: '#F44336',
    600: '#DE3D31',
    700: '#AD3026',
    800: '#86251E',
    900: '#661C17',
  },
  yellow: {
    50: '#FFF9E6',
    100: '#FFEEB0',
    200: '#FFE58A',
    300: '#FFD954',
    400: '#FFD233',
    500: '#FFC700',
    600: '#E8B500',
    700: '#B58D00',
    800: '#8C6D00',
    900: '#6B5400',
  },
  green: {
    50: '#E6FAEE',
    100: '#B0EECA',
    200: '#8AE6B0',
    300: '#54DA8C',
    400: '#33D375',
    500: '#00C853',
    600: '#00B64C',
    700: '#008E3B',
    800: '#006E2E',
    900: '#005423',
  },
  neutral: {
    50: '#F0F0F3',
    100: '#D0D1DB',
    200: '#BABAC9',
    300: '#9A9BB1',
    400: '#8688A1',
    500: '#686A8A',
    600: '#5F607E',
    700: '#4A4B62',
    800: '#393A4C',
    900: '#2C2D3A',
  },
  white: '#FFFFFF',
  black: '#292929',
  transparent: 'transparent',
  /**
   * Colors used directly inside 🌷 Design frames but NOT declared in the Color System frame.
   * Kept verbatim so screens match pixel-for-pixel (flagged in PLAN.md as design-system debt).
   */
  frame: {
    /** headings: "Message", contact name in chat header, "Type a message" placeholder */
    ink: '#0D1217',
    /** chat container borders, outgoing bubble timestamp */
    line: '#E9EAEB',
    /** "Code Invalid" OTP error text + error underline */
    tomato: '#FF6347',
    /** light-blue gradient end stop */
    lightBlueEnd: '#03A9F4',
    /** dark-mode sheet grabber (Profile _ Edit_2, Add members_2) */
    grabberDark: '#DBD6CE',
  },
  /**
   * Third-party brand colours — NOT in Figma. Google "G" mark per Google Sign-In branding
   * guidelines (the mark must keep its own colours).
   */
  brand: {
    googleBlue: '#4285F4',
    googleGreen: '#34A853',
    googleYellow: '#FBBC05',
    googleRed: '#EA4335',
  },
  /** alpha overlays used in frames (Button Md fill white @10%, dark input white @20%) */
  overlay: {
    white10: 'rgba(255, 255, 255, 0.1)',
    white20: 'rgba(255, 255, 255, 0.2)',
    /** Sign Up _ User Information placeholder avatar: white @50% over the header (both themes) */
    white50: 'rgba(255, 255, 255, 0.5)',
    /** long-pressed message highlight (blue-500 @ 10%) — not in Figma */
    blue10: 'rgba(21, 101, 192, 0.1)',
    /** sheet / modal backdrop measured on Profile _ Edit, Add members, Help Center detail: neutral-900 (#2C2D3A) @ 80% */
    scrim80: 'rgba(44, 45, 58, 0.8)',
  },
} as const;

/** Linear gradients exactly as defined in Figma (stops + handle-derived direction). */
export const gradients = {
  /** style "Gradient Blue" 19:3763 — rgb(21,101,192) → rgb(15,72,136) */
  blue: {
    colors: ['#1565C0', '#0F4888'] as const,
    start: { x: 0, y: 0 },
    end: { x: 0.9673, y: 0.7183 },
  },
  /** style "Gradient Light Blue" 18:440 — rgb(64,196,255) → rgb(3,169,244) */
  lightBlue: {
    colors: ['#40C4FF', '#03A9F4'] as const,
    start: { x: 0, y: 0 },
    end: { x: 0.9673, y: 0.7183 },
  },
} as const;

/** Font family: Roboto (Figma "Typography" frame — 12 weights available). */
export const fontFamily = {
  light: 'Roboto_300Light',
  regular: 'Roboto_400Regular',
  medium: 'Roboto_500Medium',
  semiBold: 'Roboto_600SemiBold',
  bold: 'Roboto_700Bold',
  /** sheet titles (Profile _ Edit, Add members to group) are set in Poppins Medium — measured from the frames */
  sheetTitle: 'Poppins_500Medium',
  /** About App footer (credits) is set in Poppins Light 14 / Medium for the name */
  credits: 'Poppins_300Light',
} as const;

/**
 * Text styles from the Figma "Typography" frame. Names mirror Figma text-style names
 * ("<size>px/<weight>"). Letter spacing 5% is converted to px (size × 0.05).
 * lineHeight: Figma uses "Auto" (intrinsic, 100% of font metrics) for these styles;
 * Roboto intrinsic line height = 1.171875 × size (e.g. 22px → 25.78px, confirmed in node 19:3902).
 */
const AUTO_LH = 1.171875;
const t = (size: number, family: string, letterSpacingPct = 0) => ({
  fontFamily: family,
  fontSize: size,
  lineHeight: Math.round(size * AUTO_LH * 100) / 100,
  letterSpacing: Math.round(size * letterSpacingPct * 100) / 100,
});

export const typography = {
  '40/semiBold': t(40, fontFamily.semiBold),
  '30/bold': t(30, fontFamily.bold, 0.05),
  '22/semiBold-wide': t(22, fontFamily.semiBold, 0.05),
  '22/semiBold': t(22, fontFamily.semiBold),
  '22/regular': t(22, fontFamily.regular),
  '18/semiBold': t(18, fontFamily.semiBold),
  '18/regular': t(18, fontFamily.regular),
  '16/semiBold': t(16, fontFamily.semiBold),
  '16/regular': t(16, fontFamily.regular),
  '16/light': t(16, fontFamily.light),
  '12/medium': t(12, fontFamily.medium),
  '12/regular': t(12, fontFamily.regular),
  /** Add Friend result phone "(+44) 50 9285 3022" */
  '12/semiBold': t(12, fontFamily.semiBold),
  /** Edit Profile / Create Group field labels "Name", "Gender" (glyph cap 10) */
  '14/regular': t(14, fontFamily.regular),
  /** group sender name above incoming bubbles, member counts */
  '14/medium': t(14, fontFamily.medium),
  /** Profile name "John Lennon" (glyph ascender 18) */
  '24/semiBold': t(24, fontFamily.semiBold),
  /** sheet "Save" / "Add" gradient pill */
  '20/bold': t(20, fontFamily.bold),
  /* ---- Frame-measured styles (outlined text in frames; sizes measured from glyph outlines) ---- */
  /** Auth header title "Login"/"Register" */
  'authTitle': t(35, fontFamily.bold, 0.05),
  /** Auth header subtitle "Enter your mobile phone" / "Enter OTP Code" */
  'authSubtitle': t(32, fontFamily.medium, 0.05),
  /** "Sent to : (+44) …" */
  'authCaption': t(20, fontFamily.medium, 0.05),
  /** "You will get a code via sms." */
  '20/regular': t(20, fontFamily.regular),
  /** phone input "(+44)" + number */
  '24/regular': t(24, fontFamily.regular),
  /** Introduce titles "Group Chatting" … */
  introTitle: t(25, fontFamily.semiBold, 0.05),
  /** "Version 2.1.0" */
  '18/medium': t(18, fontFamily.medium),
  /** Skip / Next */
  '16/medium': t(16, fontFamily.medium),
  /** bottom-sheet title: Poppins Medium 16 (glyph box 188×17 on "Add members to group"), Figma auto line height 1.5 */
  sheetTitle: { fontFamily: fontFamily.sheetTitle, fontSize: 16, lineHeight: 24, letterSpacing: 0 },
  /** About App credits: Poppins Light 14 on a 21 line (ink matches "All rights reserved." 124/125 px); name in Poppins Medium */
  credits: { fontFamily: fontFamily.credits, fontSize: 14, lineHeight: 21, letterSpacing: 0 },
  creditsStrong: { fontFamily: fontFamily.sheetTitle, fontSize: 14, lineHeight: 21, letterSpacing: 0 },
  /** "(+44)" country code */
  '24/light': t(24, fontFamily.light),
  /** "Get started" */
  '24/bold': t(24, fontFamily.bold),
  /** Slogan text (node 21:1734): Roboto SemiBold 22 / line-height 36px fixed */
  slogan: { fontFamily: fontFamily.semiBold, fontSize: 22, lineHeight: 36, letterSpacing: 0 },
} as const;

export type TypographyToken = keyof typeof typography;

/** Figma "Border Radius & Spacing" frame. */
export const radius = {
  sm: 6,
  md: 12,
  lg: 18,
  /** section banner / card radius used on frames (22) and device frame (40) — Figma frame props */
  xl: 22,
  full: 9999,
} as const;

export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  14: 56,
} as const;

/** Effect styles from "Box Shadow" frame. RN supports boxShadow strings (New Architecture). */
export const shadows = {
  /** "Shadow" 19:3918 — 0 4 12 rgba(13,10,44,0.06) */
  base: '0px 4px 12px rgba(13, 10, 44, 0.06)',
  /** "Shadow-Soft" 19:3919 — 0 4 6 rgba(13,10,44,0.06) */
  soft: '0px 4px 6px rgba(13, 10, 44, 0.06)',
  /** "Shadow-Dark" 19:3920 — 0 6 20 rgba(13,10,44,0.10) */
  dark: '0px 6px 20px rgba(13, 10, 44, 0.10)',
  /** "Shadow-1" 19:3921 — 0 4 12 rgba(0,0,0,0.06) */
  s1: '0px 4px 12px rgba(0, 0, 0, 0.06)',
  /** "Shadow-2" 19:3922 — 0 4 10 rgba(0,0,0,0.10) */
  s2: '0px 4px 10px rgba(0, 0, 0, 0.10)',
  /** "Shadow-3" 19:3923 — 0 0 20 rgba(0,0,0,0.15) */
  s3: '0px 0px 20px rgba(0, 0, 0, 0.15)',
  /** bottom Navbar (frames): 0 -4 20 rgba(13,10,44,0.06) */
  navbar: '0px -4px 20px rgba(13, 10, 44, 0.06)',
  /** Add Friend / Create Group PopUp: 0 0 100 rgba(0,0,0,0.2) */
  popup: '0px 0px 100px rgba(0, 0, 0, 0.2)',
} as const;

/** Custom Color Chat swatches (outgoing bubble fill); "slate" is the Figma custom example (neutral-700) */
export const bubbleSwatches = {
  blue: palette.blue[500],
  slate: palette.neutral[700],
  lightBlue: palette.lightBlue[900],
  green: palette.green[800],
  red: palette.red[700],
} as const;

/** Screen frame metrics (all 🌷 Design frames). */
export const layout = {
  frameWidth: 393,
  frameHeight: 852,
  gridColumns: 4,
  gridGutter: 24,
  gridMargin: 24,
} as const;

/**
 * Semantic color roles. Every value is taken from a paired Light/Dark frame
 * (light→dark mapping extracted by design/colormap.py walking both SVG trees in parallel).
 */
export const lightColors = {
  /** frame background (Light: White, Dark: Black #292929) */
  bg: palette.white,
  /** bottom navbar / sheets (Navbar: White → neutral-800) */
  surface: palette.white,
  /** conversation scroll area (Chat Container: neutral-50 → neutral-900) */
  chatBg: palette.neutral[50],
  /** web only: page area around the centered phone-width app column */
  webBackdrop: palette.neutral[100],
  /** chat container top/bottom hairlines (E9EAEB → neutral-400) */
  chatLine: palette.frame.line,
  /** headings (#0D1217 → neutral-50) */
  textTitle: palette.frame.ink,
  /** body / names (neutral-900 → neutral-50) */
  textPrimary: palette.neutral[900],
  /** timestamps (neutral-500 → neutral-300) */
  textMeta: palette.neutral[500],
  /** phone/subtitle (neutral-500 → neutral-100) */
  textSubtle: palette.neutral[500],
  /** last-message preview, inactive nav label (neutral-300 both) */
  textMuted: palette.neutral[300],
  /** brand-blue copy: intro titles, slogan, version (blue-500 → light-blue-500) */
  textBrand: palette.blue[500],
  /** auth header title/subtitle on the header disc (White → light-blue-500) */
  textOnHeader: palette.white,
  /** "You will get a code via sms." (light-blue-900 → light-blue-50) */
  textHint: palette.lightBlue[900],
  /** "Remember me" (neutral-900 → neutral-100) */
  textLabel: palette.neutral[900],
  /** placeholder colour (opacity 0.3 applied by Figma layer): neutral-900 → neutral-50 */
  placeholder: palette.neutral[900],
  /** phone input underline: idle (neutral-900 → neutral-100), focused (light-blue-500 → neutral-100) */
  inputLine: palette.neutral[900],
  inputLineFocus: palette.lightBlue[500],
  /** OTP cell underline idle (neutral-900 → neutral-50); focus light-blue-500; error red-500 (both) */
  otpLine: palette.neutral[900],
  otpLineFocus: palette.lightBlue[500],
  otpLineError: palette.red[500],
  /** "Resend Code" link (light-blue-900 both; layer opacity 0.4 while timer runs) */
  link: palette.lightBlue[900],
  /** default icon tint (neutral-900 → neutral-50) */
  icon: palette.neutral[900],
  /** pill button (Register) bg (blue-50 → neutral-900) and text (blue-500 → light-blue-500) */
  pillBg: palette.blue[50],
  pillText: palette.blue[500],
  /** auth header disc fill: gradient light-blue (light) / blue-900 solid (dark) */
  headerDiscStroke: palette.lightBlue[50],
  headerDiscSolid: null as string | null,
  /** introduce screens */
  introBg: palette.lightBlue[100],
  introDisc: palette.white,
  introDiscStroke: palette.lightBlue[50],
  /** "Get started" label (White → Black) */
  onAccentStrong: palette.white,
  /** chats header band */
  headerBand: palette.blue[600],
  /** message bubbles */
  bubbleIn: palette.white,
  bubbleInText: palette.neutral[900],
  bubbleInMeta: palette.neutral[100],
  bubbleOut: palette.blue[500],
  bubbleOutText: palette.white,
  bubbleOutMeta: palette.frame.line,
  /** composer input (neutral-50 → white @20%) and placeholder (ink → white, both @30%) */
  composerBg: palette.neutral[50],
  composerPlaceholder: palette.frame.ink,
  /** round icon buttons ("Button Md"): white @10% in both themes */
  iconButtonBg: palette.overlay.white10,
  badgeBg: palette.lightBlue[500],
  badgeText: palette.white,
  accent: palette.lightBlue[500],
  danger: palette.red[500],
  errorText: palette.frame.tomato,
  onPrimary: palette.white,
  /** checkbox */
  checkboxOff: palette.neutral[900],
  checkboxOn: palette.blue[500],
  /** PopUp bg (White → neutral-700) and pressed item (neutral-50 → neutral-800) */
  popupBg: palette.white,
  /* ---- modern chat features (not in Figma — built from Figma colours) ---- */
  /** conversation date separator pill: the incoming-bubble white on the neutral-50 container */
  datePillBg: palette.white,
  datePillText: palette.neutral[500],
  /** reply quote inside an incoming (white) bubble */
  quoteInBg: palette.neutral[50],
  quoteInBar: palette.lightBlue[500],
  quoteInName: palette.blue[500],
  quoteInText: palette.neutral[500],
  /** reply quote inside an outgoing (blue) bubble */
  quoteOutBg: palette.overlay.white20,
  quoteOutBar: palette.white,
  /** reply bar above the composer: sits on the composer surface */
  quoteBarName: palette.blue[500],
  /** swipe-to-reply arrow disc */
  replyHintBg: palette.white,
  replyHintIcon: palette.lightBlue[500],
  /** long-pressed bubble highlight behind the row */
  selectedRow: palette.overlay.blue10,
  /** chat-row swipe actions */
  swipeMute: palette.lightBlue[500],
  swipeRead: palette.blue[500],
  swipeDelete: palette.red[500],
  popupItemPressed: palette.neutral[50],
  /** header search input (White both) */
  searchBg: palette.white,
  /** bordered form field (Add Friend "Input"): stroke neutral-100 → neutral-500, text ink → neutral-50 */
  /** text/icons on the blue header band (BG) — white in both themes */
  textOnBand: palette.white,
  fieldBorder: palette.neutral[100],
  /** form-field label (Name, Phone Number…) / field border inside a sheet */
  fieldLabel: palette.neutral[500],
  sheetFieldBorder: palette.neutral[100],
  fieldText: palette.frame.ink,
  fieldPlaceholder: palette.frame.ink,
  /** Add Friend empty illustration (light-blue-500 @10%) and add-user action */
  illustration: palette.lightBlue[500],
  /** loading placeholders (skeleton rows) */
  skeleton: palette.neutral[50],
  scrim: palette.overlay.scrim80,
  sheetBg: palette.white,
  /** Sign Up _ User Information: placeholder avatar (white @50%) + edit button (blue-600, both themes) */
  avatarPlaceholder: palette.overlay.white50,
  avatarGlyph: palette.white,
  avatarEditBg: palette.blue[600],
  /** "Continue with Google" button — NOT in Figma: surface + Add Friend field stroke */
  socialBg: palette.white,
  senderName: palette.neutral[200],
  /** About App_2: light-blue-50 page (dark: blue-900), title + version blue-600 */
  aboutBg: palette.lightBlue[50],
  /** "E-Chat" / version: Gradient Blue text; the solid stand-in is its 700 end (glyphs read #12579F→#0F4888) */
  aboutTitle: palette.blue[700],
  /** credits ink */
  credits: palette.black,
  /** Profile "Edit Profile" solid button (light-blue-500 + white, both themes) */
  solidButtonBg: palette.lightBlue[500],
  dialCode: palette.neutral[300],
  /* ---- Profile / More / Security / Groups frames ---- */
  /** settings divider + Profile separators (#E9EAEB in both themes) */
  divider: palette.frame.line,
  /** 1.7.0 grouped cards: border + row separators (soft white line in dark) */
  hairline: palette.frame.line,
  /** text links/actions on cards (Add account…) */
  cardLink: palette.lightBlue[900],
  /** quiet status pill ("Signed out") */
  pillMuted: palette.neutral[50],
  switchOff: palette.neutral[100],
  switchKnob: palette.white,
  /** Logout button on Profile: red-50 fill, red-400 label (same in dark) */
  dangerSoftBg: palette.red[50],
  dangerSoftText: palette.red[400],
  /** Edit Profile / Add members sheets (light white, dark neutral-700) */
  modalSheetBg: palette.white,
  /** sheet title ink: #292929 light / neutral-50 dark */
  sheetTitle: palette.black,
  grabber: palette.neutral[100],
  /** Cancel / Skip pill: light-blue-50 fill, light-blue-500 label (both themes) */
  softButtonBg: palette.lightBlue[50],
  softButtonText: palette.lightBlue[500],
  /** Create Group "Add members to group" row */
  addRowBg: palette.lightBlue[50],
  /** measured: "Add members to group" ink #03A9F4 */
  addRowText: palette.frame.lightBlueEnd,
  removeIcon: palette.red[500],
  /** Groups avatar stack ring + "+10" chip */
  stackRing: palette.white,
  stackChipBg: palette.neutral[900],
  stackChipText: palette.white,
  /** help-center chips */
  chipBg: palette.neutral[50],
  chipText: palette.neutral[900],
  /** Help Center questions + chevrons; search-field magnifier (Help, Add members) */
  helpText: palette.neutral[900],
  searchIcon: palette.neutral[200],
};

export type ColorRoles = { [K in keyof typeof lightColors]: (typeof lightColors)[K] extends string ? string : string | null };

export const darkColors: ColorRoles = {
  bg: palette.black,
  surface: palette.neutral[800],
  chatBg: palette.neutral[900],
  webBackdrop: palette.black,
  chatLine: palette.neutral[400],
  textTitle: palette.neutral[50],
  textPrimary: palette.neutral[50],
  textMeta: palette.neutral[300],
  textSubtle: palette.neutral[100],
  textMuted: palette.neutral[300],
  textBrand: palette.lightBlue[500],
  textOnHeader: palette.lightBlue[500],
  textHint: palette.lightBlue[50],
  textLabel: palette.neutral[100],
  placeholder: palette.neutral[50],
  inputLine: palette.neutral[100],
  inputLineFocus: palette.neutral[100],
  otpLine: palette.neutral[50],
  otpLineFocus: palette.lightBlue[500],
  otpLineError: palette.red[500],
  link: palette.lightBlue[900],
  icon: palette.neutral[50],
  pillBg: palette.neutral[900],
  pillText: palette.lightBlue[500],
  headerDiscStroke: palette.neutral[900],
  headerDiscSolid: palette.blue[900],
  introBg: palette.blue[900],
  introDisc: palette.black,
  introDiscStroke: palette.neutral[900],
  onAccentStrong: palette.black,
  headerBand: palette.blue[600],
  bubbleIn: palette.white,
  bubbleInText: palette.neutral[900],
  bubbleInMeta: palette.neutral[100],
  bubbleOut: palette.blue[500],
  bubbleOutText: palette.white,
  bubbleOutMeta: palette.frame.line,
  composerBg: palette.overlay.white20,
  composerPlaceholder: palette.white,
  iconButtonBg: palette.overlay.white10,
  badgeBg: palette.lightBlue[500],
  badgeText: palette.white,
  accent: palette.lightBlue[500],
  danger: palette.red[400],
  errorText: palette.frame.tomato,
  onPrimary: palette.white,
  checkboxOff: palette.neutral[100],
  checkboxOn: palette.lightBlue[500],
  popupBg: palette.neutral[700],
  datePillBg: palette.neutral[700],
  datePillText: palette.neutral[100],
  quoteInBg: palette.neutral[50],
  quoteInBar: palette.lightBlue[500],
  quoteInName: palette.blue[500],
  quoteInText: palette.neutral[500],
  quoteOutBg: palette.overlay.white20,
  quoteOutBar: palette.white,
  quoteBarName: palette.lightBlue[500],
  replyHintBg: palette.neutral[700],
  replyHintIcon: palette.lightBlue[500],
  selectedRow: palette.overlay.white10,
  swipeMute: palette.lightBlue[500],
  swipeRead: palette.blue[500],
  swipeDelete: palette.red[400],
  popupItemPressed: palette.neutral[800],
  searchBg: palette.white,
  textOnBand: palette.white,
  fieldBorder: palette.neutral[500],
  fieldLabel: palette.neutral[100],
  sheetFieldBorder: palette.neutral[400],
  fieldText: palette.neutral[50],
  fieldPlaceholder: palette.neutral[50],
  illustration: palette.lightBlue[500],
  skeleton: palette.neutral[800],
  scrim: palette.overlay.scrim80,
  sheetBg: palette.black,
  avatarPlaceholder: palette.overlay.white50,
  avatarGlyph: palette.white,
  avatarEditBg: palette.blue[600],
  socialBg: palette.neutral[900],
  senderName: palette.neutral[400],
  aboutBg: palette.blue[900],
  /** Figma dark uses blue-600 (1.6:1 on blue-900); light-blue-500 keeps ≥ 4.5:1 */
  aboutTitle: palette.lightBlue[500],
  credits: palette.neutral[50],
  /** Profile "Edit Profile" solid button (light-blue-500 + white, both themes) */
  solidButtonBg: palette.lightBlue[500],
  dialCode: palette.neutral[300],
  /* ---- Profile / More / Security / Groups frames ---- */
  /** settings divider + Profile separators (#E9EAEB in both themes) */
  divider: palette.frame.line,
  hairline: 'rgba(255, 255, 255, 0.09)',
  cardLink: palette.lightBlue[300],
  pillMuted: 'rgba(255, 255, 255, 0.08)',
  switchOff: palette.neutral[100],
  switchKnob: palette.white,
  /** Logout button on Profile: red-50 fill, red-400 label (same in dark) */
  dangerSoftBg: 'rgba(239, 83, 80, 0.16)',
  dangerSoftText: '#FF7A75',
  /** Edit Profile / Add members sheets (light white, dark neutral-700) */
  modalSheetBg: palette.neutral[700],
  sheetTitle: palette.neutral[50],
  grabber: palette.frame.grabberDark,
  /** Cancel / Skip pill: light-blue-50 fill, light-blue-500 label (both themes) */
  /** dark: tinted glass instead of the light-mode pale-blue pill (it glowed white on black) */
  softButtonBg: 'rgba(64, 196, 255, 0.14)',
  softButtonText: palette.lightBlue[300],
  /** Create Group "Add members to group" row */
  /** Create Group_2 (dark): the add row keeps its light-blue-50 fill with #03A9F4 text */
  addRowBg: 'rgba(64, 196, 255, 0.14)',
  addRowText: palette.lightBlue[300],
  removeIcon: palette.red[500],
  /** Groups avatar stack ring + "+10" chip */
  stackRing: palette.black,
  stackChipBg: palette.neutral[600],
  stackChipText: palette.white,
  /** help-center chips */
  chipBg: palette.neutral[400],
  chipText: palette.neutral[900],
  helpText: palette.neutral[100],
  searchIcon: palette.neutral[100],
};

/** Interaction states. disabled = Figma "Button" layer opacity 0.4 (Login_Empty CTA). */
export const states = {
  /** Add Friend empty illustration (Card Search @10%) */
  illustrationOpacity: 0.1,
  disabledOpacity: 0.4,
  /** NOT in Figma — pending user decision (PLAN.md Q-states). */
  pressedOpacity: 0.72,
  /** placeholder layers use opacity 0.3 in frames */
  placeholderOpacity: 0.3,
} as const;

export const tokens = {
  states,
  palette,
  gradients,
  fontFamily,
  typography,
  radius,
  spacing,
  shadows,
  layout,
  lightColors,
  darkColors,
} as const;

export default tokens;

/** stacking order for overlays that live inside a screen (not in a Modal) */
export const layers = {
  band: 1,
  dropdown: 2,
  popup: 10,
} as const;
