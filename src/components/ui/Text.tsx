import { Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { typography, type ColorRoles, type TypographyToken } from '@/theme/tokens';

type Props = TextProps & {
  variant: TypographyToken;
  color?: keyof ColorRoles;
  align?: TextStyle['textAlign'];
};

export function Text({ variant, color = 'textPrimary', align, style, ...rest }: Props) {
  const { colors } = useTheme();
  const c = colors[color];
  return (
    <RNText
      {...rest}
      style={[typography[variant], { color: typeof c === 'string' ? c : undefined, textAlign: align }, style]}
    />
  );
}
