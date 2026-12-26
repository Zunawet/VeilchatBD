import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { CountryCode } from 'libphonenumber-js';

import type { Scheme } from '@/theme/ThemeProvider';
import { deviceCountry } from '@/utils/phone';

type SettingsState = {
  /** null = follow system (Figma "Dark Mode" toggle in More screen sets explicit value) */
  themeOverride: Scheme | null;
  onboarded: boolean;
  /** "Remember me": keep the last sign-in email and pre-fill it on Login */
  rememberMe: boolean;
  lastEmail: string;
  /** false after Logout: identity + chats stay on the device and resume when the same email signs in again */
  signedIn: boolean;
  setSignedIn: (v: boolean) => void;
  /** last country picked in a phone field (default: device region) */
  country: CountryCode;
  setThemeOverride: (s: Scheme | null) => void;
  setOnboarded: (v: boolean) => void;
  setRememberMe: (v: boolean) => void;
  setLastEmail: (email: string) => void;
  setCountry: (c: CountryCode) => void;
  /* ---- More / Security (More_9, Security_9) ---- */
  language: Language;
  setLanguage: (l: Language) => void;
  /** "Mute Notification": no notification sound / banner for any chat */
  muteAll: boolean;
  /** "Custom Notification": per-category toggles (Setting Notification frame) */
  notif: NotifPrefs;
  /** "Hide Chat History": chat list hides message previews */
  hideHistory: boolean;
  /** Privacy: send presence heartbeats (others see "online" / "last seen") */
  showOnline: boolean;
  /** Calls: always-on background connection (permanent notification) so calls ring with the app closed */
  bgCalls: boolean;
  /** in-app animations. On by default even when the phone's own animations are off (many emulators and
   *  battery savers set Android's animation scale to 0, which would otherwise freeze every animation) */
  animations: boolean;
  /** update pop-up: last app version whose release notes + Terms were accepted ('' = never) */
  acceptedVersion: string;
  setAcceptedVersion: (v: string) => void;
  /** Security_9 "Security" master switch + methods */
  security: { enabled: boolean; pin: boolean; face: boolean; fingerprint: boolean };
  /** salted SHA-256 of the 4-digit PIN ('' = no PIN) */
  pinHash: string;
  pinSalt: string;
  set: <K extends PatchableKey>(key: K, value: SettingsState[K]) => void;
  setSecurity: (patch: Partial<SettingsState['security']>) => void;
  setNotif: (patch: Partial<NotifPrefs>) => void;
  setPin: (hash: string, salt: string) => void;
  /** Settings → "Switch to Veilgram": which interface opens (same account, chats and data) */
  appMode: AppMode;
  setAppMode: (m: AppMode) => void;
};

export type AppMode = 'wechat' | 'wegram';

/** UI strings exist in English only for now; the dropdown lists what is actually translated. */
export type Language = 'English';
export const LANGUAGES: Language[] = ['English'];
export type NotifPrefs = { messages: boolean; groups: boolean; preview: boolean; sound: boolean; vibrate: boolean };
type PatchableKey = 'muteAll' | 'hideHistory' | 'showOnline' | 'bgCalls' | 'animations';

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      themeOverride: null,
      onboarded: false,
      rememberMe: false,
      lastEmail: '',
      signedIn: true,
      setSignedIn: (signedIn) => set({ signedIn }),
      country: deviceCountry(),
      setThemeOverride: (themeOverride) => set({ themeOverride }),
      setOnboarded: (onboarded) => set({ onboarded }),
      // unticking forgets the saved address immediately
      setRememberMe: (rememberMe) => set(rememberMe ? { rememberMe } : { rememberMe, lastEmail: '' }),
      setLastEmail: (lastEmail) => set((s) => (s.rememberMe ? { lastEmail } : s)),
      setCountry: (country) => set({ country }),
      language: 'English',
      setLanguage: (language) => set({ language }),
      muteAll: false,
      notif: { messages: true, groups: true, preview: true, sound: true, vibrate: true },
      hideHistory: false,
      showOnline: true,
      bgCalls: true,
      animations: true,
      acceptedVersion: '',
      setAcceptedVersion: (acceptedVersion) => set({ acceptedVersion }),
      security: { enabled: false, pin: false, face: false, fingerprint: false },
      pinHash: '',
      pinSalt: '',
      set: (key, value) => set({ [key]: value } as Pick<SettingsState, typeof key>),
      setSecurity: (patch) => set((s) => ({ security: { ...s.security, ...patch } })),
      setNotif: (patch) => set((s) => ({ notif: { ...s.notif, ...patch } })),
      appMode: 'wechat',
      setAppMode: (appMode) => set({ appMode }),
      setPin: (pinHash, pinSalt) => set((s) => ({ pinHash, pinSalt, security: { ...s.security, pin: !!pinHash, enabled: s.security.enabled || !!pinHash } })),
    }),
    { name: 'echat.settings', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
