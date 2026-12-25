import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/** let a tap on the arrow button land before the form slides back (web has no keyboard events) */
const BLUR_SETTLE_MS = 250;

/**
 * "Keyboard up" state for auth screens (Login / Sign Up _ Typing frames raise the form and flatten the disc).
 * Native: keyboard show/hide events. Web: any field focused.
 */
export function useAuthKeyboard() {
  const [keyboard, setKeyboard] = useState(false);
  const [focused, setFocused] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return {
    raised: Platform.OS === 'web' ? focused : keyboard,
    onFocus: () => {
      if (timer.current) clearTimeout(timer.current);
      setFocused(true);
    },
    onBlur: () => {
      timer.current = setTimeout(() => setFocused(false), BLUR_SETTLE_MS);
    },
  };
}
