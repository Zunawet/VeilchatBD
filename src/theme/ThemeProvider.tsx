import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { useSettings } from '@/store/settings';
import { darkColors, lightColors, type ColorRoles } from '@/theme/tokens';

export type Scheme = 'light' | 'dark';
type ThemeValue = { scheme: Scheme; colors: ColorRoles };

const ThemeContext = createContext<ThemeValue>({ scheme: 'light', colors: lightColors });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const override = useSettings((s) => s.themeOverride);
  const scheme: Scheme = override ?? (system === 'dark' ? 'dark' : 'light');
  const value = useMemo<ThemeValue>(
    () => ({ scheme, colors: scheme === 'dark' ? darkColors : lightColors }),
    [scheme],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  return useContext(ThemeContext);
}
