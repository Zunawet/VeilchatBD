import { Platform } from 'react-native';

/** Web preview only: Figma inputs have no browser focus ring (focus is shown by the underline/border tokens). */
export function installWebFocusReset() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (document.getElementById('echat-focus-reset')) return;
  const el = document.createElement('style');
  el.id = 'echat-focus-reset';
  el.textContent = 'input:focus,textarea:focus{outline:none}';
  document.head.appendChild(el);
}
