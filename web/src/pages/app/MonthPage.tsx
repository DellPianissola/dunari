import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconScale,
  IconTarget,
} from '@tabler/icons-react';
import {
  biggestEntries,
  byCategory,
  byMember,
  carriedOver,
  dueCaption,
  entryCaption,
  isShared,
  monthEntries,
  monthIncomes,
  monthSummary,
  nextDue,
  yearRows,
} from '@dunari/core/lib/ledger';
import { emptyText } from '@dunari/core/lib/filters';
import { GOAL_TEXTS, goalsCaption, goalsOfMonth } from '@dunari/core/lib/goals';
import { formatCents } from '@dunari/core/lib/money';
import {
  countedOpening,
  featuredObjective,
  OBJECTIVE_TEXTS,
  objectiveProgress,
  objectiveRows,
  OPENING_TEXTS,
} from '@dunari/core/lib/objectives';
import {
  addMonths,
  monthNumber,
  shortMonth,
  yearOf,
} from '@dunari/core/lib/month';
import {
  entryCountIn,
  SCREEN_TEXTS,
  SCREEN_LABELS,
} from '@dunari/core/lib/screens';
import { colorOf } from '../../components/CategoryIcon';
import { Cents } from '../../components/Cents';
import { AreaLine, Donut, StackedBar } from '../../components/charts';
import { Legend } from '../../components/Legend';
import { Meter } from '../../components/Meter';
import { MotionList } from '../../components/MotionList';
import { OpeningModal } from '../../components/OpeningModal';
import { Card } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { useEntryModal, useEntryTarget } from '../../components/useEntryModal';
import { categoryColor } from '../../theme';
import { IncomesCard } from './IncomesCard';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { MonthHeader, type PeriodProps } from './MonthHeader';

export function MonthPage({ month, onMonth }: PeriodProps) {
  const filtered = useFilteredSpace();
  const { space, categories, expenses, incomes, filtering, filteringIncomes } =
    filtered;
  const ledger = useSpace();
  const goals = goalsOfMonth(ledger, month);
  const featured = featuredObjective(
    objectiveRows(ledger.objectives, ledger.deposits),
  );
  const opening = useEntryTarget<never>();
  const { openExpense, openIncome, modal } = useEntryModal(month);
  const entries = monthEntries(expenses, month);
  const summary = monthSummary(expenses, incomes, month);
  const rows = yearRows(
    expenses,
    incomes,
    yearOf(month),
    countedOpening(filtered),
  );
  const position = monthNumber(month) - 1;
  const accumulatedCents = rows[position].accumulatedCents;
  const due = nextDue(expenses, new Date());
  const carried = carriedOver(expenses, month);
  const carriedCents = carried.reduce((total, entry) => total + entry.cents, 0);
  const categoryRows = byCategory(entries, categories).map((share) => ({
    key: share.item.id,
    name: share.item.name,
    color: colorOf(share.item),
    cents: share.cents,
    percent: share.percent,
  }));
  const memberRows = byMember(entries, space.members).map((share) => ({
    key: share.item.id,
    name: share.item.name,
    color: categoryColor(share.item.color),
    cents: share.cents,
    percent: share.percent,
  }));

  return (
    <>
      <MonthHeader
        title={SCREEN_LABELS.month}
        month={month}
        onMonth={onMonth}
        onNewExpense={() => openExpense()}
      />

      <div className="dunari-page">
        <div className="dunari-grid" data-layout="hero">
          <Card className="dunari-hero">
            <header className="dunari-hero-head">
              <p className="dunari-eyebrow">{SCREEN_TEXTS.accumulated}</p>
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
                  <span className="dunari-figure">
                    {formatCents(due.cents)}
                  </span>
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
                <p className="dunari-caption">{objectiveProgress(featured)}</p>
              </Card>
            )}
          </div>
        </div>

        <div className="dunari-grid" data-layout="stats">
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
            caption={goalsCaption(goals.rows)}
          />
        </div>

        <div className="dunari-grid" data-layout="breakdown">
          <Card title={SCREEN_TEXTS.byCategory}>
            {categoryRows.length ? (
              <div className="dunari-donut-row">
                <div className="dunari-donut-wrap">
                  <Donut
                    slices={categoryRows.map((row) => ({
                      key: row.key,
                      value: row.cents,
                      color: row.color,
                    }))}
                  />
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

          <Card
            title={
              isShared(space) ? SCREEN_TEXTS.byMember : SCREEN_TEXTS.biggest
            }
          >
            {!isShared(space) ? (
              <MotionList
                className="dunari-rows"
                order={month}
                empty={emptyText('expenses', filtering)}
              >
                {biggestEntries(entries).map((entry) => (
                  <li key={entry.expense.id}>
                    <button
                      type="button"
                      onClick={() => openExpense(entry.expense)}
                    >
                      <span>
                        <strong>{entry.expense.name}</strong>
                        <small>{entryCaption(entry)}</small>
                      </span>
                      <span className="dunari-figure">
                        {formatCents(entry.cents)}
                      </span>
                    </button>
                  </li>
                ))}
              </MotionList>
            ) : entries.length === 0 ? (
              <p className="dunari-empty">{emptyText('expenses', filtering)}</p>
            ) : (
              <>
                <StackedBar
                  slices={memberRows.map((row) => ({
                    key: row.key,
                    value: row.cents,
                    color: row.color,
                  }))}
                />
                <Legend rows={memberRows} />
              </>
            )}
          </Card>

          <IncomesCard
            month={month}
            incomes={monthIncomes(incomes, month)}
            space={space}
            filtering={filteringIncomes}
            onOpen={openIncome}
          />
        </div>
        {modal}
        <OpeningModal
          opened={opening.target.opened}
          turn={opening.target.turn}
          month={month}
          onClose={opening.close}
        />
      </div>
    </>
  );
}
