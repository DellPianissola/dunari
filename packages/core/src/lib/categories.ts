import type { CategoryView } from '@dunari/contracts/ledger';
import type { CustomColor } from '../../../../brand/theme';

export type { CustomColor };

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
  'building',
  'key',
  'sofa',
  'bed',
  'tools',
  'plant',
  'cart',
  'bag',
  'package',
  'utensils',
  'coffee',
  'pizza',
  'beer',
  'apple',
  'cake',
  'car',
  'fuel',
  'parking',
  'bus',
  'bike',
  'plane',
  'beach',
  'map',
  'receipt',
  'bolt',
  'droplet',
  'flame',
  'wifi',
  'phone',
  'laptop',
  'tv',
  'repeat',
  'ticket',
  'movie',
  'music',
  'gamepad',
  'camera',
  'ball',
  'barbell',
  'heart',
  'pill',
  'stethoscope',
  'tooth',
  'scissors',
  'sparkles',
  'shirt',
  'diamond',
  'baby',
  'paw',
  'people',
  'gift',
  'church',
  'book',
  'school',
  'briefcase',
  'card',
  'bank',
  'coins',
  'piggy',
  'chart',
  'shield',
  'umbrella',
  'star',
  'dots',
] as const;

export const CATEGORY_NAME_MAX_LENGTH = 40;

export type PaletteColor = (typeof CATEGORY_COLORS)[number];
export type CategoryColor = PaletteColor | CustomColor;
export type CategoryIcon = (typeof CATEGORY_ICONS)[number];

const isPaletteColor = (color: string): color is PaletteColor =>
  (CATEGORY_COLORS as readonly string[]).includes(color);

export const isCustomColor = (color: string): color is CustomColor =>
  /^#[0-9a-f]{6}$/i.test(color);

export function customColorOf(typed: string): CustomColor | null {
  const color = `#${typed.trim().replace(/^#/, '').toUpperCase()}`;
  return isCustomColor(color) ? color : null;
}

export function categoryColorKey(color: string): CategoryColor {
  return isPaletteColor(color) || isCustomColor(color) ? color : 'slate';
}

export function categoryIconKey(icon: string): CategoryIcon {
  return (CATEGORY_ICONS as readonly string[]).includes(icon)
    ? (icon as CategoryIcon)
    : 'dots';
}

export function activeCategories(categories: CategoryView[]): CategoryView[] {
  return listedCategories(categories).filter((category) => !category.archived);
}

export function archivedCategories(categories: CategoryView[]): CategoryView[] {
  return listedCategories(categories).filter((category) => category.archived);
}

export function colorPicker(categories: CategoryView[]): () => PaletteColor {
  const used = new Map<PaletteColor, number>(
    CATEGORY_COLORS.map((color) => [color, 0]),
  );
  const take = (color: PaletteColor) =>
    used.set(color, (used.get(color) ?? 0) + 1);
  activeCategories(categories)
    .map((category) => categoryColorKey(category.color))
    .filter(isPaletteColor)
    .forEach(take);
  return () => {
    const [color] = [...used].sort((a, b) => a[1] - b[1])[0];
    take(color);
    return color;
  };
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
