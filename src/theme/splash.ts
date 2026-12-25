/**
 * Launch sequence (cold start only): Logo → "Made by Zunawet" → Welcome → app.
 * Flat 2D and calm (user, 1.3.0: "very clean and good"): one ease-out curve, short fades and small
 * slides, every motion plays once — no springs, loops, particles or glow. The unique touches are
 * chat gestures: typing dots inside the logo, a "delivered" tick, the name typed with a caret,
 * the credit arriving as a message, the welcome name wiped in.
 */
export const splash = {
  /** how long each stage stays on screen (ms) */
  stages: { logo: 2350, credit: 1900, welcome: 1400 },
  out: 220,
  in: 360,
  exit: 260,

  /** logo: typing dots inside the front bubble */
  dots: { start: 120, appear: 180, stagger: 120, waveAt: 560, wave: 240, waveStagger: 90, lift: 4, size: 11, gap: 9, outAt: 1080 },
  /** "delivered" tick on the back bubble */
  tick: { at: 1080, draw: 280 },
  /** then the mark lifts and the name is typed */
  liftAt: 1280,
  lift: 52,
  move: 560,
  type: { at: 1380, perLetter: 60 },
  caret: { w: 2, h: 30, blink: 260 },
  rise: 8,
  stagger: 90,

  /** credit bubble */
  bubble: { at: 160, grow: 320, from: 0.72, typing: 520, padX: 22, padY: 12, radius: 18 },
  /** welcome name wipe */
  wipe: { at: 140, dur: 520 },
} as const;
