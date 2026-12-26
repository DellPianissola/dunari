import { createTheme, type CSSVariablesResolver } from '@mantine/core';
import {
  DISPLAY_FONT,
  FONT,
  FONT_SIZE,
  ICON_SIZE,
  MOTION,
  motionVariables,
  PALETTE,
  RADIUS,
  scaleVariables,
  SPACING,
  THEMES,
  type CategoryColorKey,
  type CustomColor,
  categoryHex,
  type ColorToken,
  type ThemeName,
  type ThemeColors,
} from '../../../brand/theme';
import { SCENES, type SceneColors, type SceneTone } from '../../../brand/scene';
import { CATEGORY_COLORS } from '@dunari/core/lib/categories';
import { shadesOf } from './shades';

export const FONT_STACK = `'${FONT.family}', system-ui, sans-serif`;
export const DISPLAY_STACK = `'${DISPLAY_FONT}', Georgia, serif`;
const MODAL_OVERLAY_BLUR = 3;
const MODAL_TITLE_WEIGHT = 600;
const MODAL_TRANSITION = {
  in: { opacity: 1, transform: 'translateY(0) scale(1)' },
  out: {
    opacity: 0,
    transform: `translateY(${SPACING[2]}px) scale(${MOTION.scale.press})`,
  },
  transitionProperty: 'opacity, transform',
};

const SELECT_MAX_HEIGHT = 320;

const POP = {
  duration: MOTION.duration.fast,
  timingFunction: MOTION.easeOut,
};
export const POP_FROM_RIGHT = { ...POP, transition: 'pop-top-right' } as const;

export { ICON_SIZE, MOTION, SPACING };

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

export function fontSize(key: keyof typeof FONT_SIZE): string {
  return `var(--dunari-font-size-${kebab(key)})`;
}

export function categoryColor(key: CategoryColorKey | CustomColor): string {
  return key.startsWith('#')
    ? `light-dark(${categoryHex(key, 'light')}, ${categoryHex(key, 'dark')})`
    : `var(--dunari-category-${key})`;
}

export function categoryVariables(scheme: ThemeName): Record<string, string> {
  return Object.fromEntries(
    CATEGORY_COLORS.map((key) => [
      `--dunari-category-${key}`,
      categoryHex(key, scheme),
    ]),
  );
}

function schemeVariables(scheme: ThemeName): Record<string, string> {
  const colors = THEMES[scheme];
  return {
    ...colorVariables(colors),
    ...sceneVariables(SCENES[scheme]),
    ...categoryVariables(scheme),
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

export const brandVariables = () => ({
  variables: {
    '--dunari-font-display': DISPLAY_STACK,
    ...scaleVariables(),
    ...motionVariables(),
  },
  light: schemeVariables('light'),
  dark: schemeVariables('dark'),
});

export const resolveVariables: CSSVariablesResolver = brandVariables;

export const theme = createTheme({
  primaryColor: 'copper',
  colors: { copper: shadesOf(PALETTE.copper) },
  fontFamily: FONT_STACK,
  headings: { fontFamily: FONT_STACK },
  defaultRadius: RADIUS.control,
  respectReducedMotion: true,
  components: {
    Modal: {
      defaultProps: {
        radius: RADIUS.card,
        overlayProps: { blur: MODAL_OVERLAY_BLUR },
        // Hiding the scroll bar restyles every element of the page.
        removeScrollProps: { removeScrollBar: false },
        transitionProps: {
          transition: MODAL_TRANSITION,
          duration: MOTION.duration.base,
          timingFunction: MOTION.easeOut,
        },
      },
      styles: {
        content: { background: color('surface') },
        header: { background: color('surface') },
        title: {
          fontSize: fontSize('heading'),
          fontWeight: MODAL_TITLE_WEIGHT,
        },
      },
    },
    Popover: {
      defaultProps: {
        radius: RADIUS.card,
        shadow: 'lg',
        transitionProps: { ...POP, transition: 'pop-top-left' },
      },
      styles: {
        dropdown: {
          background: color('surface'),
          borderColor: color('border'),
        },
      },
    },
    Menu: {
      defaultProps: {
        transitionProps: {
          transition: 'pop-bottom-left',
          duration: MOTION.duration.fast,
          timingFunction: MOTION.easeOut,
        },
      },
      styles: {
        dropdown: {
          background: color('surface'),
          borderColor: color('border'),
        },
      },
    },
    TooltipFloating: {
      classNames: { tooltip: 'dunari-tip' },
      styles: {
        tooltip: {
          padding: `${SPACING[4]}px ${SPACING[5]}px`,
          border: `1px solid ${color('border')}`,
          borderRadius: RADIUS.control,
          background: color('surface'),
          boxShadow: 'var(--mantine-shadow-lg)',
          color: color('text'),
          fontSize: fontSize('small'),
        },
      },
    },
    Select: {
      defaultProps: {
        allowDeselect: false,
        checkIconPosition: 'right',
        maxDropdownHeight: SELECT_MAX_HEIGHT,
        comboboxProps: {
          shadow: 'lg',
          transitionProps: { ...POP, transition: 'pop-top-left' },
        },
      },
      classNames: {
        dropdown: 'dunari-select-dropdown',
        option: 'dunari-select-option',
      },
    },
  },
});
