import {
  BUDGET_TEXTS,
  type BudgetRow,
  budgetCaption,
  budgetChoices,
  budgetRule,
  monthBudgets,
} from '@dunari/core/lib/budgets';
import type { YearMonth } from '@dunari/core/lib/month';
import { useMoney } from '@dunari/core/sync/hiddenValues';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { BudgetModal } from '../../components/BudgetModal';
import { CategoryBadge } from '../../components/CategoryIcon';
import { Meter } from '../../components/Meter';
import { MotionList } from '../../components/MotionList';
import { Card } from '../../components/PageHeader';
import { Targeted, useEntryTarget } from '../../components/entryTarget';

function Budget({ row }: { row: BudgetRow }) {
  const money = useMoney();
  const rule = budgetRule(row, money);

  return (
    <>
      <span className="dunari-budget-head">
        <CategoryBadge category={row.category} />
        <span className="dunari-ledger-name">
          <strong>{row.category.name}</strong>
          <small>{budgetCaption(row, money)}</small>
          {rule && <small>{rule}</small>}
        </span>
        <span
          className="dunari-figure"
          data-tone={row.over ? 'negative' : undefined}
        >
          {row.percent}%
        </span>
      </span>
      <Meter label={row.category.name} percent={row.fill} />
    </>
  );
}

export function BudgetsCard({ month }: { month: YearMonth }) {
  const ledger = useSpace();
  const editing = useEntryTarget<BudgetRow>();
  const rows = monthBudgets(ledger, month);
  const open = budgetChoices(ledger.categories, ledger.budgets, month);

  return (
    <Card
      title={BUDGET_TEXTS.panel}
      action={
        open.length > 0 && (
          <button
            type="button"
            className="dunari-link"
            onClick={() => editing.open()}
          >
            {BUDGET_TEXTS.add}
          </button>
        )
      }
    >
      <MotionList
        className="dunari-budgets"
        order={month}
        empty={BUDGET_TEXTS.none}
      >
        {rows.map((row) => (
          <li
            key={row.category.id}
            className="dunari-budget"
            data-over={row.over ? '' : undefined}
          >
            <button type="button" onClick={() => editing.open(row)}>
              <Budget row={row} />
            </button>
          </li>
        ))}
      </MotionList>
      <Targeted target={editing}>
        {({ opened, item, turn }) => (
          <BudgetModal
            opened={opened}
            turn={turn}
            month={month}
            row={item}
            onClose={editing.close}
          />
        )}
      </Targeted>
    </Card>
  );
}
