import { Fragment } from 'react';
import { categoryOf } from '@dunari/core/lib/categories';
import {
  entryDay,
  entryDetails,
  monthIncomes,
  monthSummary,
} from '@dunari/core/lib/ledger';
import { entryGroups } from '@dunari/core/lib/entryGroups';
import { emptyText } from '@dunari/core/lib/filters';
import { formatCents } from '@dunari/core/lib/money';
import {
  entryCount,
  SCREEN_TEXTS,
  SCREEN_LABELS,
} from '@dunari/core/lib/screens';
import { CategoryBadge } from '../../components/CategoryIcon';
import { Cents } from '../../components/Cents';
import { MotionList } from '../../components/MotionList';
import { Card } from '../../components/PageHeader';
import { useEntryModal } from '../../components/useEntryModal';
import { BudgetsCard } from './BudgetsCard';
import { IncomesCard } from './IncomesCard';
import {
  useFilteredSpace,
  useLedgerFilter,
} from '@dunari/core/sync/ledgerFilter';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { EntrySort } from './EntrySort';
import { MonthHeader, type PeriodProps } from './MonthHeader';

export function EntriesPage({ month, onMonth }: PeriodProps) {
  const { space, categories, expenses, incomes, filtering, filteringIncomes } =
    useFilteredSpace();
  const { openExpense, openIncome, modal } = useEntryModal(month);
  const { order, setOrder } = useLedgerFilter();
  const { expenses: all } = useSpace();
  const groups = entryGroups({
    shown: expenses,
    all,
    month,
    order,
    categories,
  });
  const count = groups.reduce(
    (total, { entries }) => total + entries.length,
    0,
  );
  const summary = monthSummary(expenses, incomes, month);

  return (
    <>
      <MonthHeader
        title={SCREEN_LABELS.entries}
        month={month}
        onMonth={onMonth}
        onNewExpense={() => openExpense()}
      />

      <div className="dunari-page">
        <div className="dunari-grid" data-layout="ledger">
          <Card
            className="dunari-card-pinned"
            title={SCREEN_TEXTS.entriesOfMonth}
            action={
              <div className="dunari-ledger-tools">
                <span className="dunari-caption">
                  {entryCount(count)} · <Cents value={summary.expenseCents} />
                </span>
                <EntrySort order={order} onOrder={setOrder} />
              </div>
            }
          >
            <MotionList
              className="dunari-ledger"
              order={month}
              empty={emptyText('expenses', filtering)}
            >
              {groups.map((group) => (
                <Fragment key={group.kind}>
                  {groups.length > 1 && (
                    <li className="dunari-ledger-group">
                      <h3>{group.label}</h3>
                      <span className="dunari-figure">
                        {formatCents(group.cents)}
                      </span>
                    </li>
                  )}
                  {group.entries.map((entry) => (
                    <li key={entry.expense.id}>
                      <button
                        type="button"
                        onClick={() => openExpense(entry.expense)}
                      >
                        <span className="dunari-ledger-day">
                          {entryDay(entry, month)}
                        </span>
                        <CategoryBadge
                          category={categoryOf(
                            categories,
                            entry.expense.categoryId,
                          )}
                        />
                        <span className="dunari-ledger-name">
                          <strong>{entry.expense.name}</strong>
                          <small>
                            {entryDetails(entry, categories, space)}
                          </small>
                        </span>
                        <span className="dunari-figure">
                          {formatCents(entry.cents)}
                        </span>
                      </button>
                    </li>
                  ))}
                </Fragment>
              ))}
            </MotionList>
          </Card>

          <div className="dunari-stack">
            <IncomesCard
              month={month}
              incomes={monthIncomes(incomes, month)}
              space={space}
              filtering={filteringIncomes}
              onOpen={openIncome}
            />
            <BudgetsCard month={month} />
          </div>
        </div>
        {modal}
      </div>
    </>
  );
}
