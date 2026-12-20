import { yearRows, yearTotals } from '@dunari/core/lib/ledger';
import { formatCents } from '@dunari/core/lib/money';
import { monthName, shortMonth, type YearMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS, SCREENS } from '@dunari/core/lib/screens';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { PairedBars } from '../../components/charts';
import { StepNav } from '../../components/MonthNav';
import { Card, PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';

interface Props {
  year: number;
  onYear(year: number): void;
  onOpenMonth(month: YearMonth): void;
}

function balanceTone(cents: number): 'positive' | 'negative' | undefined {
  if (cents === 0) return undefined;
  return cents < 0 ? 'negative' : 'positive';
}

export function YearPage({ year, onYear, onOpenMonth }: Props) {
  const { expenses, incomes } = useSpace();
  const rows = yearRows(expenses, incomes, year);
  const totals = yearTotals(rows);

  return (
    <>
      <PageHeader
        title={SCREENS[2].label}
        nav={
          <StepNav
            label={String(year)}
            previous={SCREEN_TEXTS.previousYear}
            next={SCREEN_TEXTS.nextYear}
            onStep={(direction) => onYear(year + direction)}
          />
        }
      />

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
            income: row.incomeCents,
            expense: row.expenseCents,
          }))}
        />
        <div className="dunari-table-wrap">
          <table className="dunari-table">
            <thead>
              <tr>
                <th scope="col">{SCREEN_TEXTS.month}</th>
                <th scope="col">{SCREEN_TEXTS.incomes}</th>
                <th scope="col">{SCREEN_TEXTS.expenses}</th>
                <th scope="col">{SCREEN_TEXTS.balance}</th>
                <th scope="col">{SCREEN_TEXTS.accumulatedShort}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.month}>
                  <th scope="row">
                    <button
                      type="button"
                      onClick={() => onOpenMonth(row.month)}
                    >
                      {monthName(row.month)}
                    </button>
                  </th>
                  <td>{formatCents(row.incomeCents)}</td>
                  <td>{formatCents(row.expenseCents)}</td>
                  <td data-tone={balanceTone(row.balanceCents)}>
                    {formatCents(row.balanceCents)}
                  </td>
                  <td>{formatCents(row.accumulatedCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
