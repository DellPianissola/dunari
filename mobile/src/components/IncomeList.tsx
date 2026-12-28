import type { IncomeView } from '@dunari/core/api/spaces';
import { emptyText } from '@dunari/core/lib/filters';
import {
  incomeCaption,
  monthIncomes,
  monthSummary,
} from '@dunari/core/lib/ledger';
import { formatCents } from '@dunari/core/lib/money';
import type { YearMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { useTheme } from '../theme/theme';
import { Card, MutedLine } from './Card';
import { ListRow } from './ListRow';
import { Rows } from './Rows';

interface Props {
  month: YearMonth;
  onEdit: (income: IncomeView) => void;
}

export function IncomeList({ month, onEdit }: Props) {
  const { colors } = useTheme();
  const { incomes, space, filteringIncomes } = useFilteredSpace();
  const rows = monthIncomes(incomes, month);
  const total = monthSummary([], incomes, month).incomeCents;

  return (
    <Card
      title={SCREEN_TEXTS.monthIncomes}
      aside={rows.length > 0 ? formatCents(total) : undefined}
      asideColor={colors.positive}
    >
      <Rows
        order={month}
        empty={<MutedLine text={emptyText('incomes', filteringIncomes)} />}
      >
        {rows.map((income) => (
          <ListRow
            key={income.id}
            name={income.name}
            caption={incomeCaption(income, space)}
            cents={income.amountCents}
            amountColor={colors.positive}
            onPress={() => onEdit(income)}
          />
        ))}
      </Rows>
    </Card>
  );
}
