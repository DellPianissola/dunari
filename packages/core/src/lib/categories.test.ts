import type { CategoryView } from '@dunari/contracts/ledger';
import { contrastRatio, mixed } from '../../../../brand/contrast';
import {
  CATEGORY_TINT,
  categoryHex,
  THEMES,
  type ThemeName,
} from '../../../../brand/theme';
import tokens from '../../../../brand/tokens.json';
import shared from '../../../../shared/categories.json';
import {
  FALLBACK_CATEGORY,
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  CATEGORY_NAME_MAX_LENGTH,
  categoryColorKey,
  categoryIconKey,
  categoryOf,
  colorPicker,
  customColorOf,
  isCustomColor,
  listedCategories,
  offeredCategories,
} from './categories';
import { SPENDER_COLORS } from './ledger';

const GRAPHIC_CONTRAST = 3;
const TEXT_CONTRAST = 4.5;
const THEME_NAMES: ThemeName[] = ['light', 'dark'];

const category = (over: Partial<CategoryView>): CategoryView => ({
  id: 'id',
  name: 'Mercado',
  color: 'sand',
  icon: 'cart',
  position: 0,
  archived: false,
  deleted: false,
  ...over,
});

it('keeps the fallback category among the ones a space starts with', () => {
  expect(shared.defaults.map(({ name }) => name)).toContain(FALLBACK_CATEGORY);
});

describe('categories', () => {
  it('mirror the shared lists', () => {
    expect([...CATEGORY_COLORS]).toEqual(shared.colors);
    expect([...CATEGORY_ICONS]).toEqual(shared.icons);
    expect(CATEGORY_NAME_MAX_LENGTH).toBe(shared.nameMaxLength);
  });

  it('have a brand color for every key, in both themes', () => {
    expect(Object.keys(tokens.category).sort()).toEqual(
      [...CATEGORY_COLORS].sort(),
    );
  });

  it('fall back on a key this build does not know', () => {
    expect(categoryColorKey('neon')).toBe('slate');
    expect(categoryIconKey('rocket')).toBe('dots');
    expect(categoryColorKey('teal')).toBe('teal');
  });

  it.each(shared.customColor.valid)('take %j as a free colour', (color) => {
    expect(isCustomColor(color)).toBe(true);
    expect(categoryColorKey(color)).toBe(color);
  });

  it.each(shared.customColor.invalid)('do not take %j as one', (color) => {
    expect(isCustomColor(color)).toBe(false);
    expect(categoryColorKey(color)).toBe('slate');
  });

  it('read a typed colour with or without the hash', () => {
    expect(customColorOf(' d4813a ')).toBe('#D4813A');
    expect(customColorOf('#d4813a')).toBe('#D4813A');
    expect(customColorOf('#d48')).toBeNull();
  });

  it('suggest a colour of the palette, never a free one', () => {
    const free = category({ color: '#00FF7F' });
    expect(colorPicker([free])()).toBe('copper');
  });

  it('offer what is in use, in order, plus the one already chosen', () => {
    const list = [
      category({ id: 'c', position: 2 }),
      category({ id: 'archived', position: 1, archived: true }),
      category({ id: 'a', position: 0 }),
      category({ id: 'gone', position: 3, deleted: true }),
    ];
    expect(offeredCategories(list, null).map((item) => item.id)).toEqual([
      'a',
      'c',
    ]);
    expect(offeredCategories(list, 'archived').map((item) => item.id)).toEqual([
      'a',
      'archived',
      'c',
    ]);
    expect(offeredCategories(list, 'gone').map((item) => item.id)).toEqual([
      'a',
      'c',
    ]);
    expect(listedCategories(list).map((item) => item.id)).toEqual([
      'a',
      'archived',
      'c',
    ]);
    expect(list.map((item) => item.id)).toEqual(['c', 'archived', 'a', 'gone']);
    expect(categoryOf(list, 'a')?.position).toBe(0);
    expect(categoryOf(list, 'nope')).toBeUndefined();
  });

  describe.each(THEME_NAMES)('colors in the %s theme', (theme) => {
    const { surface, surfaceRaised, background, onAccent } = THEMES[theme];

    it.each([
      ...CATEGORY_COLORS,
      ...(['#FFFF00', '#FFFFFF', '#000000', '#00FF7F', '#0000FF'] as const),
    ])('draw %s as an icon, a dot or a slice', (key) => {
      const hex = categoryHex(key, theme);
      const backdrops = [
        surface,
        surfaceRaised,
        background,
        mixed(hex, surface, CATEGORY_TINT),
      ];
      for (const backdrop of backdrops) {
        expect(contrastRatio(hex, backdrop)).toBeGreaterThanOrEqual(
          GRAPHIC_CONTRAST,
        );
      }
    });

    it.each(SPENDER_COLORS)('carry a label on a %s bar', (key) => {
      expect(
        contrastRatio(onAccent, categoryHex(key, theme)),
      ).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    });
  });
});
