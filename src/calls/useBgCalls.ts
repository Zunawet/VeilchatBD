import { useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';

import { syncKeepAlive } from '@/calls/keepAlive';
import { nativeCalls } from '@/calls/native';
import { useSettings } from '@/store/settings';

/** Settings → Calls: "Always ring" switch + battery-optimisation state (Android). */
export function useBgCalls() {
  const on = useSettings((s) => s.bgCalls);
  const set = useSettings((s) => s.set);
  const [battery, setBattery] = useState(() => nativeCalls.isIgnoringBatteryOptimizations());
  useEffect(() => {
    // returning from the system battery dialog
    const sub = AppState.addEventListener('change', (st) => st === 'active' && setBattery(nativeCalls.isIgnoringBatteryOptimizations()));
    return () => sub.remove();
  }, []);
  const toggle = async (v: boolean) => {
    set('bgCalls', v);
    if (v && Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      // the permanent notification and incoming-call alerts need this on Android 13+
      await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS' as never).catch(() => null);
    }
    syncKeepAlive();
  };
  return {
    supported: nativeCalls.available,
    on,
    toggle: (v: boolean) => void toggle(v),
    batteryOk: battery,
    fixBattery: () => nativeCalls.openBatterySettings(),
  };
}
