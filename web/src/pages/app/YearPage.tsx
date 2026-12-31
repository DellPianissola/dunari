import { useState } from 'react';
import { IconArrowUp } from '@tabler/icons-react';
import { yearRows, yearTotals } from '@dunari/core/lib/ledger';
import { countedOpening } from '@dunari/core/lib/objectives';
import {
  monthName,
  monthNumber,
  shortMonth,
  type YearMonth,
} from '@dunari/core/lib/month';
import { SCREEN_TEXTS, SCREEN_LABELS } from '@dunari/core/lib/screens';
import {
  nextYearSort,
  sortedYearRows,
  YEAR_ORDER,
  type YearColumn,
  type YearSort,
} from '@dunari/core/lib/yearSort';
import { PairedBars } from '../../components/charts';
import { StepNav } from '../../components/MonthNav';
import { Card, PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { TRAVELLING } from '../../motion/places';
import { useListMotion } from '../../motion/useListMotion';
import { ICON_SIZE } from '../../theme';
import { LedgerFilters } from './LedgerFilters';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { useMoney } from '@dunari/core/sync/hiddenValues';

interface Props {
  year: number;
  onYear(year: number): void;
  onOpenMonth(month: YearMonth): void;
}

const COLUMNS: { column: YearColumn; label: string }[] = [
  { column: 'month', label: SCREEN_TEXTS.month },
  { column: 'incomeCents', label: SCREEN_TEXTS.incomes },
  { column: 'expenseCents', label: SCREEN_TEXTS.expenses },
  { column: 'balanceCents', label: SCREEN_TEXTS.balance },
  { column: 'accumulatedCents', label: SCREEN_TEXTS.accumulatedShort },
];

function balanceTone(cents: number): 'positive' | 'negative' | undefined {
  if (cents === 0) return undefined;
  return cents < 0 ? 'negative' : 'positive';
}

function orderOf(sort: YearSort, column: YearColumn) {
  if (sort.column !== column) return undefined;
  return sort.descending ? 'descending' : 'ascending';
}

function SortHeader({
  label,
  order,
  onSort,
}: {
  label: string;
  order: 'ascending' | 'descending' | undefined;
  onSort(): void;
}) {
  return (
    <th scope="col" aria-sort={order}>
      <button type="button" onClick={onSort}>
        {label}
        <IconArrowUp aria-hidden size={ICON_SIZE.sm} />
      </button>
    </th>
  );
}

export function YearPage({ year, onYear, onOpenMonth }: Props) {
  const money = useMoney();
  const filtered = useFilteredSpace();
  const { expenses, incomes } = filtered;
  const rows = yearRows(expenses, incomes, year, countedOpening(filtered));
  const totals = yearTotals(rows);
  const [sort, setSort] = useState(YEAR_ORDER);
  const body = useListMotion<HTMLTableSectionElement>({
    moving: TRAVELLING,
  });

  return (
    <>
      <PageHeader
        title={SCREEN_LABELS.year}
        nav={
          <StepNav
            label={String(year)}
            previous={SCREEN_TEXTS.previousYear}
            next={SCREEN_TEXTS.nextYear}
            onStep={(direction) => onYear(year + direction)}
          />
        }
        tools={<LedgerFilters />}
      />

      <div className="dunari-page">
        <div className="dunari-grid" data-layout="stats">
          <StatCard
            label={SCREEN_TEXTS.incomes}
            cents={totals.incomeCents}
            tone="positive"
          />
          <StatCard
            label={SCREEN_TEXTS.expenses}
            cents={totals.expenseCents}
            tone="accent"
          />
          <StatCard
            label={SCREEN_TEXTS.yearBalance}
            cents={totals.balanceCents}
            tone="balance"
          />
        </div>

        <Card
          title={SCREEN_TEXTS.monthByMonth}
          action={
            <span className="dunari-key">
              <i data-kind="income" /> {SCREEN_TEXTS.incomes}
              <i data-kind="expense" /> {SCREEN_TEXTS.expenses}
            </span>
          }
        >
          <PairedBars
            rows={rows.map((row) => ({
              label: shortMonth(row.month),
              title: monthName(row.month),
              first: row.incomeCents,
              second: row.expenseCents,
            }))}
          />
          <div className="dunari-table-wrap">
            <table className="dunari-table">
              <thead>
                <tr>
                  {COLUMNS.map(({ column, label }) => (
                    <SortHeader
                      key={column}
                      label={label}
                      order={orderOf(sort, column)}
                      onSort={() => setSort(nextYearSort(sort, column))}
                    />
                  ))}
                </tr>
              </thead>
              <tbody ref={body}>
                {sortedYearRows(rows, sort).map((row) => (
                  <tr key={monthNumber(row.month)}>
                    <th scope="row">
                      <button
                        type="button"
                        onClick={() => onOpenMonth(row.month)}
                      >
                        {monthName(row.month)}
                      </button>
                    </th>
                    <td>{money(row.incomeCents)}</td>
                    <td>{money(row.expenseCents)}</td>
                    <td data-tone={balanceTone(row.balanceCents)}>
                      {money(row.balanceCents)}
                    </td>
                    <td>{money(row.accumulatedCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
