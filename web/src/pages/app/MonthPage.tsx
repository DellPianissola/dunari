import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconScale,
  IconTarget,
} from '@tabler/icons-react';
import {
  BIGGEST_ENTRIES,
  biggestEntries,
  dueCaption,
  entryCaption,
  isShared,
  monthIncomes,
} from '@dunari/core/lib/ledger';
import { emptyText } from '@dunari/core/lib/filters';
import { GOAL_TEXTS, goalsCaption } from '@dunari/core/lib/goals';
import {
  OBJECTIVE_TEXTS,
  objectiveProgress,
  OPENING_TEXTS,
} from '@dunari/core/lib/objectives';
import { addMonths, monthName, shortMonth } from '@dunari/core/lib/month';
import { PAYMENT_TEXTS } from '@dunari/core/lib/paymentMethods';
import {
  entryCountIn,
  SCREEN_TEXTS,
  SCREEN_LABELS,
} from '@dunari/core/lib/screens';
import { Cents } from '../../components/Cents';
import { HideValues } from '../../components/HideValues';
import { AreaLine, Donut, StackedBar } from '../../components/charts';
import { Legend } from '../../components/Legend';
import { Meter } from '../../components/Meter';
import { MotionList } from '../../components/MotionList';
import { OpeningModal } from '../../components/OpeningModal';
import { Card } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { tourTarget } from '../../components/Tour';
import { Targeted, useEntryTarget } from '../../components/entryTarget';
import { useEntryModal } from '../../components/useEntryModal';
import { useFit } from '../../motion/useFit';
import { BudgetsCard } from './BudgetsCard';
import { IncomesCard } from './IncomesCard';
import { MonthHeader, type PeriodProps } from './MonthHeader';
import { useMonthView } from './useMonthView';
import { useMoney } from '@dunari/core/sync/hiddenValues';

export function MonthPage({ month, onMonth }: PeriodProps) {
  const money = useMoney();
  const {
    space,
    incomes,
    filtering,
    filteringIncomes,
    goals,
    featured,
    entries,
    summary,
    rows,
    position,
    accumulatedCents,
    due,
    carried,
    carriedCents,
    categoryRows,
    memberRows,
    paidWithRows,
  } = useMonthView(month);
  const opening = useEntryTarget<never>();
  const { openExpense, openIncome, modal } = useEntryModal(month);
  const biggest = useFit<HTMLUListElement>(BIGGEST_ENTRIES, entries.length);

  return (
    <>
      <MonthHeader
        title={SCREEN_LABELS.month}
        guided
        eye={false}
        month={month}
        onMonth={onMonth}
        onNewExpense={() => openExpense()}
      />

      <div className="dunari-page">
        <div className="dunari-grid" data-layout="hero">
          <Card className="dunari-hero" tour="accumulated">
            <header className="dunari-hero-head">
              <div className="dunari-explained">
                <p className="dunari-eyebrow">{SCREEN_TEXTS.accumulated}</p>
                <HideValues />
              </div>
              <button
                type="button"
                className="dunari-link"
                onClick={() => opening.open()}
              >
                {OPENING_TEXTS.open}
              </button>
            </header>
            <p
              className="dunari-figure"
              data-size="xl"
              data-tone={accumulatedCents < 0 ? 'negative' : undefined}
            >
              <Cents value={accumulatedCents} />
            </p>
            <AreaLine
              values={rows.map((row) => row.accumulatedCents)}
              labels={rows.map((row) => shortMonth(row.month))}
              titles={rows.map((row) => monthName(row.month))}
              highlight={position}
            />
          </Card>

          <div className="dunari-stack">
            <Card title={SCREEN_TEXTS.nextPayment}>
              {due ? (
                <button
                  type="button"
                  className="dunari-due"
                  onClick={() => openExpense(due.expense)}
                >
                  <span>
                    <strong>{due.expense.name}</strong>
                    <small>{dueCaption(due)}</small>
                  </span>
                  <span className="dunari-figure">{money(due.cents)}</span>
                </button>
              ) : (
                <p className="dunari-empty">{SCREEN_TEXTS.noDue}</p>
              )}
            </Card>
            <Card title={SCREEN_TEXTS.carried}>
              <p className="dunari-figure" data-size="lg">
                <Cents value={carriedCents} />
              </p>
              <p className="dunari-caption">
                {entryCountIn(carried.length, addMonths(month, 1))}
              </p>
            </Card>
            {featured && (
              <Card title={OBJECTIVE_TEXTS.panel}>
                <p className="dunari-objective-name">
                  {featured.objective.name}
                </p>
                <Meter
                  label={featured.objective.name}
                  percent={featured.percent}
                />
                <p className="dunari-caption">
                  {objectiveProgress(featured, money)}
                </p>
              </Card>
            )}
          </div>
        </div>

        <div
          className="dunari-grid"
          data-layout="stats"
          {...tourTarget('summary')}
        >
          <StatCard
            label={SCREEN_TEXTS.incomes}
            cents={summary.incomeCents}
            tone="positive"
            icon={IconArrowDownLeft}
          />
          <StatCard
            label={SCREEN_TEXTS.expenses}
            cents={summary.expenseCents}
            tone="accent"
            icon={IconArrowUpRight}
          />
          <StatCard
            label={SCREEN_TEXTS.balance}
            cents={summary.balanceCents}
            tone="balance"
            icon={IconScale}
            caption={GOAL_TEXTS.beforeGoals}
          />
          <StatCard
            label={GOAL_TEXTS.afterGoals}
            cents={goals.leftCents}
            tone="balance"
            icon={IconTarget}
            caption={goalsCaption(goals.rows, money)}
          />
        </div>

        <div
          className="dunari-grid"
          data-layout="breakdown"
          data-shared={isShared(space) ? '' : undefined}
        >
          <Card title={SCREEN_TEXTS.byCategory}>
            {categoryRows.length ? (
              <div className="dunari-donut-row">
                <div className="dunari-donut-wrap">
                  <Donut slices={categoryRows} />
                  <p>
                    <strong>
                      <Cents value={summary.expenseCents} />
                    </strong>
                    <small>{SCREEN_TEXTS.inMonth}</small>
                  </p>
                </div>
                <Legend rows={categoryRows} />
              </div>
            ) : (
              <p className="dunari-empty">{emptyText('expenses', filtering)}</p>
            )}
          </Card>

          {isShared(space) && (
            <Card title={SCREEN_TEXTS.byMember}>
              {entries.length === 0 ? (
                <p className="dunari-empty">
                  {emptyText('expenses', filtering)}
                </p>
              ) : (
                <>
                  <StackedBar slices={memberRows} />
                  <Legend rows={memberRows} />
                </>
              )}
            </Card>
          )}

          <Card title={SCREEN_TEXTS.biggest}>
            <MotionList
              className="dunari-rows"
              order={month}
              empty={emptyText('expenses', filtering)}
              fit={biggest}
            >
              {biggestEntries(entries, biggest.count).map((entry) => (
                <li key={entry.expense.id}>
                  <button
                    type="button"
                    onClick={() => openExpense(entry.expense)}
                  >
                    <span>
                      <strong>{entry.expense.name}</strong>
                      <small>{entryCaption(entry)}</small>
                    </span>
                    <span className="dunari-figure">{money(entry.cents)}</span>
                  </button>
                </li>
              ))}
            </MotionList>
          </Card>

          <IncomesCard
            month={month}
            incomes={monthIncomes(incomes, month)}
            space={space}
            filtering={filteringIncomes}
            onOpen={openIncome}
          />
        </div>

        <BudgetsCard month={month} />
        {paidWithRows.length > 0 && (
          <Card title={PAYMENT_TEXTS.panel}>
            <StackedBar slices={paidWithRows} />
            <Legend rows={paidWithRows} />
          </Card>
        )}
        {modal}
        <Targeted target={opening}>
          {({ opened, turn }) => (
            <OpeningModal
              opened={opened}
              turn={turn}
              month={month}
              onClose={opening.close}
            />
          )}
        </Targeted>
      </div>
    </>
  );
}
