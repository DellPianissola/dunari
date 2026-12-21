import shared from '../../../../shared/categories.json';
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  CATEGORY_NAME_MAX_LENGTH,
  DEFAULT_CATEGORIES,
} from './default-categories';

describe('default categories', () => {
  it('match the shared contract', () => {
    expect([...CATEGORY_COLORS]).toEqual(shared.colors);
    expect([...CATEGORY_ICONS]).toEqual(shared.icons);
    expect(DEFAULT_CATEGORIES).toEqual(shared.defaults);
    expect(CATEGORY_NAME_MAX_LENGTH).toBe(shared.nameMaxLength);
  });

  it('have unique names', () => {
    const names = DEFAULT_CATEGORIES.map((category) => category.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
