import { readFileSync } from 'node:fs';
import { DEFAULT_THEME, mergeMantineTheme } from '@mantine/core';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../../../brand/contrast';
import { SCENES } from '../../../brand/scene';
import { PALETTE, THEMES, type ThemeName } from '../../../brand/theme';
import { color, colorVariables, resolveVariables, theme } from './index';
import { shadesOf } from './shades';

const SCHEMES: ThemeName[] = ['light', 'dark'];
const BACKDROPS = [
  'background',
  'surface',
  'surfaceRaised',
  'sidebar',
] as const;
const AA_TEXT = 4.5;
const AA_LARGE = 3;

describe('shadesOf', () => {
  it('keeps the brand hex at index 6, the shade a button paints', () => {
    const shades = shadesOf(PALETTE.copper);

    expect(shades).toHaveLength(10);
    expect(shades[6]).toBe(PALETTE.copper.toLowerCase());
  });
});

describe('color variables', () => {
  it('names a variable after its token', () => {
    expect(color('surfaceRaised')).toBe('var(--dunari-surface-raised)');
  });

  it.each(SCHEMES)('gives the %s scheme every token', (scheme) => {
    const resolved = resolveVariables(mergeMantineTheme(DEFAULT_THEME, theme))[
      scheme
    ];

    expect(resolved).toMatchObject(colorVariables(THEMES[scheme]));
    expect(Object.keys(colorVariables(THEMES[scheme]))).toHaveLength(
      Object.keys(THEMES[scheme]).length,
    );
  });
});

describe('motion variables', () => {
  it('hands the curves, durations and staggers of the brand to the css', () => {
    const { variables } = resolveVariables(
      mergeMantineTheme(DEFAULT_THEME, theme),
    );

    expect(variables).toMatchObject({
      '--dunari-ease-out': 'cubic-bezier(0.23, 1, 0.32, 1)',
      '--dunari-duration-fast': '140ms',
      '--dunari-duration-spring': '650ms',
      '--dunari-stagger-base': '70ms',
      '--dunari-stagger-short': '40ms',
      '--dunari-scale-press': '0.97',
    });
    expect(variables['--dunari-spring']).toMatch(/^linear\(0, .+, 1\)$/);
  });
});

describe('scale variables', () => {
  it('hands spacing, radius, type and touch sizes of the brand to the css', () => {
    const { variables } = resolveVariables(
      mergeMantineTheme(DEFAULT_THEME, theme),
    );

    expect(variables).toMatchObject({
      '--dunari-space-1': '4px',
      '--dunari-space-9': '32px',
      '--dunari-radius-card': '14px',
      '--dunari-radius-mobile-card': '12px',
      '--dunari-font-size-heading': '1.25rem',
      '--dunari-icon-size-md': '18px',
      '--dunari-opacity-category-tint': '0.16',
      '--dunari-touch-min': '44px',
      '--dunari-size-filter-panel': '384px',
      '--dunari-size-bar-radius': '5px',
      '--dunari-opacity-hint': '0.5',
    });
  });

  it('stops the motion of whoever asked for less of it', () => {
    expect(theme.respectReducedMotion).toBe(true);
  });
});

describe.each(SCHEMES)('contrast in the %s theme', (scheme) => {
  const colors = THEMES[scheme];

  it.each(BACKDROPS)('reads text and muted text on %s', (backdrop) => {
    expect(contrastRatio(colors.text, colors[backdrop])).toBeGreaterThan(
      AA_TEXT,
    );
    expect(contrastRatio(colors.muted, colors[backdrop])).toBeGreaterThan(
      AA_TEXT,
    );
  });

  it.each(['surface', 'surfaceRaised'] as const)(
    'reads positive and negative amounts on %s',
    (backdrop) => {
      expect(contrastRatio(colors.positive, colors[backdrop])).toBeGreaterThan(
        AA_TEXT,
      );
      expect(contrastRatio(colors.negative, colors[backdrop])).toBeGreaterThan(
        AA_TEXT,
      );
    },
  );

  it('reads the label of an accent button', () => {
    expect(contrastRatio(colors.onAccent, colors.accent)).toBeGreaterThan(
      AA_TEXT,
    );
  });

  it('tells an accent control apart from the page', () => {
    expect(contrastRatio(colors.accent, colors.background)).toBeGreaterThan(
      AA_LARGE,
    );
  });
});

describe('index.html', () => {
  it('paints the sky of each theme before any script runs', () => {
    const html = readFileSync('index.html', 'utf-8');

    expect(html).toContain(`background: ${SCENES.light.skyTop}`);
    expect(html).toContain(`background: ${SCENES.dark.skyTop}`);
  });
});
