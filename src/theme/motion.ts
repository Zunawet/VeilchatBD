import { Easing } from 'react-native-reanimated';

/**
 * Motion tokens. The Figma prototype has no timings, so these are our own values — the user asked for
 * "beautiful transitions and button animations" (2026-11-26). Springs are Reanimated configs.
 */
export const motion = {
  loadingReveal: 1400,
  loadingHold: 250,
  loadingDone: 1600,
  fade: 300,
  disc: 250,
  pager: 280,
  /** web screen enter (native uses the stack's own transition) */
  screen: 320,
  screenOffset: 28,
  /** sheet / modal */
  sheet: 300,
  scrim: 220,
  /** chats "+" popup */
  popup: 200,
  popupFrom: 0.86,
  /** list rows: first-paint stagger */
  stagger: 35,
  staggerMax: 12,
  rowOffset: 14,
  /** new chat bubble */
  bubble: 260,
  bubbleOffset: 16,
  bubbleFrom: 0.92,
  /** loading: skeleton pulse half-cycle, empty-state float cycle + amplitude (px) (spinner turn: `spin`) */
  pulse: 750,
  /** a screen shows its skeleton until its push transition ends — at most this long (ms) */
  reveal: 380,
  pulseLow: 0.45,
  float: 3200,
  floatAmp: 6,
  /** connection pill: wait before showing "Connecting…" (avoids flashes), "Connected" hold */
  connectDelay: 1500,
  connectedHold: 1400,
  /** OTP error shake: amplitude (px) and step (ms) */
  shake: 8,
  shakeStep: 55,
  /** typing dots */
  typingDot: 420,
  typingLift: 3,
  /** idle OTP underline width (focused cell grows to 1) */
  lineIdle: 0.92,
  /** send: paper plane flies out (px) then pops back */
  sendFly: 22,
  sendOut: 160,
  /** attachment grid stagger */
  attachStagger: 30,
  /** transient confirmation ("Invite link copied") */
  toast: 2200,
  /** spinner revolution */
  spin: 900,
  /** message menu / reply bar in-out; quote-tap jump highlight */
  menu: 180,
  highlight: 1200,
} as const;

export const springs = {
  press: { damping: 18, stiffness: 420, mass: 0.6 },
  release: { damping: 12, stiffness: 300, mass: 0.6 },
  pop: { damping: 13, stiffness: 260, mass: 0.7 },
  sheet: { damping: 24, stiffness: 240, mass: 0.9 },
  tab: { damping: 20, stiffness: 260, mass: 0.8 },
} as const;

/** How far tappables shrink while pressed. */
export const pressScale = { button: 0.92, chip: 0.96, row: 0.985, none: 1 } as const;
export type PressFeedback = keyof typeof pressScale;

/**
 * Bezier curves — the only easings Reanimated layout animations support on web as well as native.
 * outBack overshoots slightly for a soft "pop".
 */
export const curves = {
  out: Easing.bezier(0.22, 1, 0.36, 1),
  outBack: Easing.bezier(0.34, 1.56, 0.64, 1),
  in: Easing.bezier(0.55, 0, 1, 0.45),
} as const;
