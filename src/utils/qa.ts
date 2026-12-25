/**
 * Figma comparison harness (design/qa_screens_dev.py seeds `window.echatQa` in dev builds).
 * Non-Figma overlays (connection pill, date separators) stay out of the pixel comparison.
 */
export const isQaHarness = () => __DEV__ && typeof window !== 'undefined' && 'echatQa' in window;
