import { categoryOf } from '@dunari/core/lib/categories';
import {
  entryDay,
  entryDetails,
  monthEntries,
  monthIncomes,
  monthSummary,
} from '@dunari/core/lib/ledger';
import { emptyText } from '@dunari/core/lib/filters';
import { formatCents } from '@dunari/core/lib/money';
import { entryCount, SCREEN_TEXTS, SCREENS } from '@dunari/core/lib/screens';
import { CategoryBadge } from '../../components/CategoryIcon';
import { Cents } from '../../components/Cents';
import { Card } from '../../components/PageHeader';
import { useEntryModal } from '../../components/useEntryModal';
import { useListMotion } from '../../motion/useListMotion';
import { IncomesCard } from './IncomesCard';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { MonthHeader, type PeriodProps } from './MonthHeader';

export function EntriesPage({ month, onMonth }: PeriodProps) {
  const { space, categories, expenses, incomes, filtering, filteringIncomes } =
    useFilteredSpace();
  const ledger = useListMotion<HTMLUListElement>();
  const { openExpense, openIncome, modal } = useEntryModal(month);
  const entries = monthEntries(expenses, month);
  const summary = monthSummary(expenses, incomes, month);

  return (
    <>
      <MonthHeader
        title={SCREENS[1].label}
        month={month}
        onMonth={onMonth}
        onNewExpense={() => openExpense()}
      />

      <div className="dunari-grid" data-layout="ledger">
        <Card
          title={SCREEN_TEXTS.entriesOfMonth}
          action={
            <span className="dunari-caption">
              {entryCount(entries.length)} ·{' '}
              <Cents value={summary.expenseCents} />
            </span>
          }
        >
          {entries.length ? (
            <ul ref={ledger} className="dunari-ledger">
              {entries.map((entry) => (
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
                      <small>{entryDetails(entry, categories, space)}</small>
                    </span>
                    <span className="dunari-figure">
                      {formatCents(entry.cents)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dunari-empty">{emptyText('expenses', filtering)}</p>
          )}
        </Card>

        <IncomesCard
          incomes={monthIncomes(incomes, month)}
          space={space}
          filtering={filteringIncomes}
          onOpen={openIncome}
        />
      </div>
      {modal}
    </>
  );
}
