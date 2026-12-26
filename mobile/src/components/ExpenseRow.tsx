import type { ExpenseView } from '@dunari/core/api/spaces';
import { categoryOf } from '@dunari/core/lib/categories';
import type { MonthEntry } from '@dunari/core/lib/ledger';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { CategoryBadge } from './CategoryBadge';
import { ListRow } from './ListRow';

interface Props {
  entry: MonthEntry;
  caption: string;
  day?: string;
  divided?: boolean;
  onEdit: (expense: ExpenseView) => void;
}

export function ExpenseRow({ entry, caption, day, divided, onEdit }: Props) {
  const { categories } = useSpace();
  const { expense } = entry;

  return (
    <ListRow
      leading={
        <CategoryBadge category={categoryOf(categories, expense.categoryId)} />
      }
      name={expense.name}
      caption={caption}
      day={day}
      divided={divided}
      cents={entry.cents}
      onPress={() => onEdit(expense)}
    />
  );
}
