import tokens from './tokens.json';

export type ThemeName = 'light' | 'dark';
export type ThemeColors = typeof tokens.light;
export type ColorToken = keyof ThemeColors;

export const THEMES: Record<ThemeName, ThemeColors> = {
  light: tokens.light,
  dark: tokens.dark,
};

export const PALETTE = tokens.palette;
export const FONT = tokens.font;
export const DISPLAY_FONT = tokens.font.display;
export const RADIUS = tokens.radius;
export const SPACING = tokens.spacing;
export const TOUCH_MIN = tokens.size.touchMin;
