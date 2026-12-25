import { AccessibilityInfo, Alert, Platform } from 'react-native';

/** Simple OK-dialog that also works on the web build (RN's Alert is a no-op there). */
export function notice(title: string, message: string) {
  AccessibilityInfo.announceForAccessibility(`${title}. ${message}`);
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

export const COMING_SOON = {
  media: ['Coming in the next update', 'Sending photos, voice notes, files, contacts and locations is on the way. Text messages work now.'],
  mediaList: ['No shared media yet', 'Photos, links and documents shared in this chat will appear here once media messages arrive in the next update.'],
} as const satisfies Record<string, readonly [string, string]>;

/** Destructive confirmation (swipe Delete): native Alert with Cancel / confirm, `window.confirm` on web. */
export function confirmAction(title: string, message: string, confirmLabel: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) }),
  );
}
