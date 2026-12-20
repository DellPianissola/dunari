import { useColorScheme } from 'react-native';
import {
  FONT_SIZE,
  THEMES,
  type ThemeColors,
  type ThemeName,
  TOUCH_MIN,
} from '../../../brand/theme';

export {
  categoryHex,
  FONT_SIZE,
  ICON_SIZE,
  OPACITY,
  RADIUS,
  SPACING,
  TOUCH_MIN,
} from '../../../brand/theme';
export type { ThemeColors, ThemeName } from '../../../brand/theme';

export const FONTS = {
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
  display: 'Marcellus_400Regular',
} as const;

export const PILL_RADIUS = TOUCH_MIN / 2;
export const BORDER_WIDTH = 1;

const LINE_HEIGHT_RATIO = { text: 1.4, display: 1.2 } as const;

export function lineHeight(
  size: (typeof FONT_SIZE)[keyof typeof FONT_SIZE],
  kind: keyof typeof LINE_HEIGHT_RATIO = 'text',
): number {
  return Math.round(size * LINE_HEIGHT_RATIO[kind]);
}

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
