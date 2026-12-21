import type { CategoryView } from '@dunari/contracts/ledger';

export const CATEGORY_COLORS = [
  'copper',
  'sand',
  'teal',
  'sage',
  'rust',
  'plum',
  'sky',
  'olive',
  'rose',
  'slate',
] as const;

export const CATEGORY_ICONS = [
  'home',
  'cart',
  'car',
  'receipt',
  'ticket',
  'utensils',
  'heart',
  'repeat',
  'bag',
  'dots',
] as const;

export const CATEGORY_NAME_MAX_LENGTH = 40;

export type CategoryColor = (typeof CATEGORY_COLORS)[number];
export type CategoryIcon = (typeof CATEGORY_ICONS)[number];

export function categoryColorKey(color: string): CategoryColor {
  return (CATEGORY_COLORS as readonly string[]).includes(color)
    ? (color as CategoryColor)
    : 'slate';
}

export function categoryIconKey(icon: string): CategoryIcon {
  return (CATEGORY_ICONS as readonly string[]).includes(icon)
    ? (icon as CategoryIcon)
    : 'dots';
}

export function categoryOf(
  categories: CategoryView[],
  id: string,
): CategoryView | undefined {
  return categories.find((category) => category.id === id);
}

export function listedCategories(categories: CategoryView[]): CategoryView[] {
  return categories
    .filter((category) => !category.deleted)
    .sort((a, b) => a.position - b.position);
}

export function offeredCategories(
  categories: CategoryView[],
  selectedId: string | null,
): CategoryView[] {
  return categories
    .filter(
      (category) =>
        !category.deleted && (!category.archived || category.id === selectedId),
    )
    .sort((a, b) => a.position - b.position);
}
