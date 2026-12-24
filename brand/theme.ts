import { contrastRatio, mixed } from './contrast';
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
export const SIZE = tokens.size;

export type CategoryColorKey = keyof typeof tokens.category;

export type CustomColor = `#${string}`;

const isPalette = (
  color: CategoryColorKey | CustomColor,
): color is CategoryColorKey => color in tokens.category;

const GRAPHIC_CONTRAST = 3;
const INK_STEP = 0.05;

function readable(color: CustomColor, theme: ThemeName): string {
  const { surface, surfaceRaised, background, text } = THEMES[theme];
  for (let ink = 0; ink < 1; ink += INK_STEP) {
    const hex = mixed(text, color, ink);
    const tinted = mixed(hex, surface, tokens.opacity.categoryTint);
    const clear = [surface, surfaceRaised, background, tinted].every(
      (backdrop) => contrastRatio(hex, backdrop) >= GRAPHIC_CONTRAST,
    );
    if (clear) return hex.toUpperCase();
  }
  return text;
}

export function categoryHex(
  color: CategoryColorKey | CustomColor,
  theme: ThemeName,
): string {
  return isPalette(color)
    ? tokens.category[color][theme]
    : readable(color, theme);
}

export const FONT_SIZE = tokens.fontSize;
export const ICON_SIZE = tokens.iconSize;
export const OPACITY = tokens.opacity;
export const CATEGORY_TINT = tokens.opacity.categoryTint;

export const MOTION = {
  easeOut: `cubic-bezier(${tokens.motion.easeOut.join(', ')})`,
  easeOutPoints: tokens.motion.easeOut,
  easeInOutPoints: tokens.motion.easeInOut,
  easeInOut: `cubic-bezier(${tokens.motion.easeInOut.join(', ')})`,
  spring: `linear(${tokens.motion.spring.join(', ')})`,
  duration: tokens.motion.duration,
  stagger: tokens.motion.stagger,
  scale: tokens.motion.scale,
};

const PX_PER_REM = 16;

function kebab(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function variables(
  prefix: string,
  scale: Record<string, number>,
  unit: (value: number) => string,
): [string, string][] {
  return Object.entries(scale).map(([key, value]) => [
    `--dunari-${prefix}-${kebab(key)}`,
    unit(value),
  ]);
}

const px = (value: number): string => `${value}px`;
const ms = (value: number): string => `${value}ms`;

export function motionVariables(): Record<string, string> {
  return Object.fromEntries([
    ['--dunari-ease-out', MOTION.easeOut],
    ['--dunari-ease-in-out', MOTION.easeInOut],
    ['--dunari-spring', MOTION.spring],
    ...variables('duration', MOTION.duration, ms),
    ...variables('stagger', MOTION.stagger, ms),
    ...variables('scale', MOTION.scale, String),
  ]);
}

export function scaleVariables(): Record<string, string> {
  return Object.fromEntries([
    ...SPACING.map((value, index) => [
      `--dunari-space-${index + 1}`,
      px(value),
    ]),
    ...variables('radius', RADIUS, px),
    ...variables('font-size', FONT_SIZE, (value) => `${value / PX_PER_REM}rem`),
    ...variables('icon-size', ICON_SIZE, px),
    ...variables('opacity', OPACITY, String),
    ...variables('size', SIZE, px),
    ['--dunari-touch-min', px(TOUCH_MIN)],
  ]);
}
