import {
  IconCar,
  IconDots,
  IconHeart,
  IconHome,
  IconReceipt,
  IconRepeat,
  IconShoppingBag,
  IconShoppingCart,
  IconTicket,
  IconToolsKitchen2,
  type Icon,
} from '@tabler/icons-react';
import type { CategoryView } from '@dunari/contracts/ledger';
import {
  categoryColorKey,
  type CategoryIcon as IconKey,
  categoryIconKey,
} from '@dunari/core/lib/categories';
import { categoryColor, ICON_SIZE } from '../theme';

const ICONS: Record<IconKey, Icon> = {
  home: IconHome,
  cart: IconShoppingCart,
  car: IconCar,
  receipt: IconReceipt,
  ticket: IconTicket,
  utensils: IconToolsKitchen2,
  heart: IconHeart,
  repeat: IconRepeat,
  bag: IconShoppingBag,
  dots: IconDots,
};

export function colorOf(
  category: Pick<CategoryView, 'color'> | undefined,
): string {
  return categoryColor(categoryColorKey(category?.color ?? ''));
}

export function CategoryIcon({
  category,
  size = ICON_SIZE.md,
}: {
  category: Pick<CategoryView, 'icon'> | undefined;
  size?: number;
}) {
  const Glyph = ICONS[categoryIconKey(category?.icon ?? '')];
  return <Glyph aria-hidden size={size} stroke={1.7} />;
}

export function CategoryBadge({
  category,
}: {
  category: CategoryView | undefined;
}) {
  return (
    <span
      className="dunari-category-badge"
      style={{ color: colorOf(category) }}
    >
      <CategoryIcon category={category} />
    </span>
  );
}
