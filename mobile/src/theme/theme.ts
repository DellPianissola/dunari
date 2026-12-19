import { useColorScheme } from 'react-native';
import { THEMES, type ThemeColors, type ThemeName } from '../../../brand/theme';

export const FONTS = {
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
  display: 'Marcellus_400Regular',
} as const;

export interface Theme {
  name: ThemeName;
  colors: ThemeColors;
}

export function themeFor(scheme: string | null | undefined): Theme {
  const name: ThemeName = scheme === 'dark' ? 'dark' : 'light';
  return { name, colors: THEMES[name] };
}

export function useTheme(): Theme {
  return themeFor(useColorScheme());
}
