import { View } from 'react-native';
import type { ExpenseView } from '@dunari/core/api/spaces';
import {
  entryCaption,
  monthEntries,
  monthSummary,
} from '@dunari/core/lib/ledger';
import { emptyText } from '@dunari/core/lib/filters';
import { shortDate, type YearMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { Card, MutedLine } from './Card';
import { ExpenseRow } from './ExpenseRow';
import { Turn } from './Turn';

interface Props {
  month: YearMonth;
  onEdit: (expense: ExpenseView) => void;
}

export function ExpenseList({ month, onEdit }: Props) {
  const { expenses, incomes, filtering } = useFilteredSpace();
  const entries = monthEntries(expenses, month);
  const { expenseCents } = monthSummary(expenses, incomes, month);

  return (
    <Card title={SCREEN_TEXTS.expenses} asideCents={expenseCents}>
      <Turn order={month}>
        {entries.length === 0 ? (
          <MutedLine text={emptyText('expenses', filtering)} />
        ) : (
          <View>
            {entries.map((entry) => {
              const { day } = entry.expense;
              return (
                <ExpenseRow
                  key={entry.expense.id}
                  entry={entry}
                  caption={
                    day === null
                      ? entryCaption(entry)
                      : `${entryCaption(entry)} · ${shortDate(month, day)}`
                  }
                  onEdit={onEdit}
                />
              );
            })}
          </View>
        )}
      </Turn>
    </Card>
  );
}
