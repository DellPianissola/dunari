import {
  BUDGET_TEXTS,
  type BudgetRow,
  budgetChoices,
  budgetLeft,
  budgetRule,
  budgetUsed,
  monthBudgets,
} from '@dunari/core/lib/budgets';
import type { YearMonth } from '@dunari/core/lib/month';
import { useMoney } from '@dunari/core/sync/hiddenValues';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { Button } from './Button';
import { Card, MutedLine } from './Card';
import { ProgressItem } from './ProgressItem';
import { Rows } from './Rows';

interface Props {
  month: YearMonth;
  onAdd: () => void;
  onEdit: (row: BudgetRow) => void;
}

export function BudgetList({ month, onAdd, onEdit }: Props) {
  const money = useMoney();
  const ledger = useSpace();
  const rows = monthBudgets(ledger, month);
  const open = budgetChoices(ledger.categories, ledger.budgets, month);

  return (
    <Card
      title={BUDGET_TEXTS.panel}
      footer={
        open.length > 0 ? (
          <Button
            label={BUDGET_TEXTS.add}
            onPress={onAdd}
            variant="quiet"
            icon="plus"
          />
        ) : null
      }
    >
      <Rows order={month} empty={<MutedLine text={BUDGET_TEXTS.none} />}>
        {rows.map((row) => (
          <ProgressItem
            key={row.category.id}
            name={row.category.name}
            caption={budgetRule(row, money)}
            cents={row.limitCents}
            percent={row.fill}
            finished={null}
            alert={row.over}
            start={budgetUsed(row, money)}
            end={budgetLeft(row, money)}
            onPress={() => onEdit(row)}
          />
        ))}
      </Rows>
    </Card>
  );
}
