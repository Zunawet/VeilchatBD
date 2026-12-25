import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';

import { useSettingsHydrated } from '@/hooks/useHydrated';
import { useSettings } from '@/store/settings';
import { WgTabBar } from '@/wegram/TabBar';
import { useWg } from '@/wegram/theme';

/** Veilgram (Telegram-style interface): Contacts · Calls · Chats · Settings. */
export default function WegramTabs() {
  const c = useWg();
  const mode = useSettings((s) => s.appMode);
  const hydrated = useSettingsHydrated();
  if (hydrated && mode !== 'wegram') return <Redirect href="/chats" />;
  return (
    <Tabs tabBar={(props) => <WgTabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.list }, animation: 'shift' }}>
      <Tabs.Screen name="contacts" />
      <Tabs.Screen name="calls" />
      <Tabs.Screen name="chats" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
