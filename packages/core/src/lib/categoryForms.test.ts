import type { CategoryView } from '@dunari/contracts/ledger';
import names from '../../../../shared/names.json';
import shared from '../../../../shared/categories.json';
import { CATEGORY_COLORS, CATEGORY_ICONS } from './categories';
import {
  archiveRefusal,
  buildCategory,
  CATEGORY_TEXTS,
  categoryFormOf,
  categoryWrite,
  COLOR_LABELS,
  emptyCategoryForm,
  ICON_LABELS,
  restoreRefusal,
} from './categoryForms';

const category = (over: Partial<CategoryView> = {}): CategoryView => ({
  id: 'home',
  name: 'Moradia',
  color: 'copper',
  icon: 'home',
  position: 0,
  archived: false,
  deleted: false,
  ...over,
});

const market = category({
  id: 'market',
  name: 'Mercado',
  color: 'sand',
  icon: 'cart',
  position: 1,
});
const old = category({
  id: 'old',
  name: 'Pet',
  color: 'teal',
  position: 2,
  archived: true,
});
const ALL = [category(), market, old];

describe('category form', () => {
  it('names every colour and icon of the palette', () => {
    expect(Object.keys(COLOR_LABELS)).toEqual([...CATEGORY_COLORS]);
    expect(Object.keys(ICON_LABELS)).toEqual([...CATEGORY_ICONS]);
  });

  it('starts a new category on a colour no active one uses', () => {
    expect(emptyCategoryForm(ALL)).toEqual({
      name: '',
      color: 'teal',
      icon: 'dots',
    });
  });

  it('loads the category being edited, falling back on what it does not know', () => {
    expect(categoryFormOf(market)).toEqual({
      name: 'Mercado',
      color: 'sand',
      icon: 'cart',
    });
    expect(categoryFormOf(category({ color: 'neon', icon: 'ufo' }))).toEqual({
      name: 'Moradia',
      color: 'slate',
      icon: 'dots',
    });
  });

  it('says what is missing in the name', () => {
    const values = emptyCategoryForm(ALL);

    expect(buildCategory(values, ALL)).toEqual({ missing: 'Informe o nome' });
    expect(buildCategory({ ...values, name: 'x'.repeat(41) }, ALL)).toEqual({
      missing: 'Nome com até 40 caracteres',
    });
  });

  it('builds the fields with the name trimmed and the category active', () => {
    expect(
      buildCategory({ name: ' Viagem ', color: 'sky', icon: 'ticket' }, ALL),
    ).toEqual({
      fields: { name: 'Viagem', color: 'sky', icon: 'ticket', archived: false },
    });
  });

  it.each(names.same)('refuses %j when an active one is %j', (taken, typed) => {
    const others = [category({ name: taken }), market];
    const values = { ...emptyCategoryForm(others), name: typed };

    expect(buildCategory(values, others)).toEqual({
      missing: CATEGORY_TEXTS.nameTaken,
    });
  });

  it.each(names.different)('takes %j beside %j', (taken, typed) => {
    const others = [category({ name: taken })];
    const values = { ...emptyCategoryForm(others), name: typed };

    expect(buildCategory(values, others)).toHaveProperty('fields');
  });

  it('lets a category keep its own name and take the name of an archived one', () => {
    const values = categoryFormOf(market);

    expect(buildCategory(values, ALL, market)).toHaveProperty('fields');
    expect(
      buildCategory({ ...values, name: 'pet' }, ALL, market),
    ).toHaveProperty('fields');
  });
});

describe('archiving', () => {
  it.each(shared.archiving.cases)(
    'with $otherActive other active categories, allowed is $allowed',
    ({ otherActive, allowed }) => {
      const others = Array.from({ length: otherActive }, (_, index) =>
        category({ id: `other-${index}`, name: `Outra ${index}` }),
      );
      expect(archiveRefusal([market, old, ...others])).toBe(
        allowed ? null : shared.archiving.lastActive,
      );
    },
  );

  it('brings a category back unless an active one took its name', () => {
    expect(restoreRefusal(ALL, old)).toBeNull();
    expect(
      restoreRefusal([...ALL, category({ id: 'pet', name: 'PET' })], old),
    ).toBe(CATEGORY_TEXTS.nameTaken);
  });

  it('writes the category as it is, only archived or not', () => {
    expect(categoryWrite(market, true)).toEqual({
      name: 'Mercado',
      color: 'sand',
      icon: 'cart',
      archived: true,
    });
    expect(categoryWrite(old, false).archived).toBe(false);
  });
});
