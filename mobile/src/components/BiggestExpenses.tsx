import { View } from 'react-native';
import type { ExpenseView } from '@dunari/core/api/spaces';
import {
  biggestEntries,
  entryCaption,
  monthEntries,
} from '@dunari/core/lib/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { Card, MutedLine } from './Card';
import { ExpenseRow } from './ExpenseRow';
import { Turn } from './Turn';

interface Props {
  month: YearMonth;
  onEdit: (expense: ExpenseView) => void;
}

export function BiggestExpenses({ month, onEdit }: Props) {
  const { expenses } = useFilteredSpace();
  const entries = biggestEntries(monthEntries(expenses, month));

  return (
    <Card title={SCREEN_TEXTS.biggest}>
      <Turn order={month}>
        {entries.length === 0 ? (
          <MutedLine text={SCREEN_TEXTS.noExpenses} />
        ) : (
          <View>
            {entries.map((entry) => (
              <ExpenseRow
                key={entry.expense.id}
                entry={entry}
                caption={entryCaption(entry)}
                onEdit={onEdit}
              />
            ))}
          </View>
        )}
      </Turn>
    </Card>
  );
}
