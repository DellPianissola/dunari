import { createTheme, type CSSVariablesResolver } from '@mantine/core';
import {
  DISPLAY_FONT,
  FONT,
  PALETTE,
  RADIUS,
  THEMES,
  type ColorToken,
  type ThemeColors,
} from '../../../brand/theme';
import { SCENES, type SceneColors, type SceneTone } from '../../../brand/scene';
import { shadesOf } from './shades';

const FONT_STACK = `'${FONT.family}', system-ui, sans-serif`;
export const DISPLAY_STACK = `'${DISPLAY_FONT}', Georgia, serif`;

function kebab(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

export function sceneColor(tone: SceneTone): string {
  return `var(--dunari-scene-${kebab(tone)})`;
}

export function sceneVariables(colors: SceneColors): Record<string, string> {
  return Object.fromEntries(
    (Object.keys(colors) as SceneTone[]).map((tone) => [
      `--dunari-scene-${kebab(tone)}`,
      colors[tone],
    ]),
  );
}

function variableName(token: ColorToken): string {
  return `--dunari-${kebab(token)}`;
}

export function color(token: ColorToken): string {
  return `var(${variableName(token)})`;
}

export function colorVariables(colors: ThemeColors): Record<string, string> {
  return Object.fromEntries(
    (Object.keys(colors) as ColorToken[]).map((token) => [
      variableName(token),
      colors[token],
    ]),
  );
}

function schemeVariables(
  colors: ThemeColors,
  scene: SceneColors,
): Record<string, string> {
  return {
    ...colorVariables(colors),
    ...sceneVariables(scene),
    '--mantine-color-body': colors.background,
    '--mantine-color-text': colors.text,
    '--mantine-color-dimmed': colors.muted,
    '--mantine-color-default': colors.surface,
    '--mantine-color-default-hover': colors.surfaceRaised,
    '--mantine-color-default-color': colors.text,
    '--mantine-color-default-border': colors.border,
    '--mantine-primary-color-filled': colors.accent,
    '--mantine-primary-color-filled-hover': colors.accent,
    '--mantine-primary-color-contrast': colors.onAccent,
  };
}

export const resolveVariables: CSSVariablesResolver = () => ({
  variables: { '--dunari-font-display': DISPLAY_STACK },
  light: schemeVariables(THEMES.light, SCENES.light),
  dark: schemeVariables(THEMES.dark, SCENES.dark),
});

export const theme = createTheme({
  primaryColor: 'copper',
  colors: { copper: shadesOf(PALETTE.copper) },
  fontFamily: FONT_STACK,
  headings: { fontFamily: FONT_STACK },
  defaultRadius: RADIUS.control,
});
