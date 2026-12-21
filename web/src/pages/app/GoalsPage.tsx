import { type CSSProperties, useState } from 'react';
import { Button, TextInput, VisuallyHidden } from '@mantine/core';
import {
  IconCheck,
  IconPigMoney,
  IconPlus,
  IconScale,
  IconTarget,
} from '@tabler/icons-react';
import type { GoalView } from '@dunari/contracts/ledger';
import { ENTRY_TEXTS } from '@dunari/core/lib/entryForms';
import {
  GOAL_TEXTS,
  type GoalRow,
  goalRule,
  goalTotals,
  leftAfterGoals,
  monthGoals,
  parseDoneCents,
  yearGoals,
} from '@dunari/core/lib/goals';
import { monthSummary } from '@dunari/core/lib/ledger';
import { formatAmount, formatCents } from '@dunari/core/lib/money';
import {
  addMonths,
  monthLabel,
  monthName,
  shortMonth,
  type YearMonth,
  yearOf,
} from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { PairedBars } from '../../components/charts';
import { GoalModal } from '../../components/GoalModal';
import { StepNav } from '../../components/MonthNav';
import { Card, PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { useEntryTarget } from '../../components/useEntryModal';
import { useListMotion } from '../../motion/useListMotion';
import { ICON_SIZE } from '../../theme';
import type { PeriodProps } from './MonthHeader';

function DoneField({ row, month }: { row: GoalRow; month: YearMonth }) {
  const { setGoalDone } = useSpace();
  const saved = row.doneCents > 0 ? formatAmount(row.doneCents) : '';
  const [text, setText] = useState(saved);

  function commit() {
    const cents = parseDoneCents(text);
    if (cents === null) {
      setText(saved);
    } else if (cents !== row.doneCents) {
      setGoalDone(row.goal.id, month, cents);
    }
  }

  return (
    <TextInput
      className="dunari-goal-done"
      aria-label={`${GOAL_TEXTS.doneLabel}: ${row.goal.name}`}
      inputMode="decimal"
      placeholder={ENTRY_TEXTS.amountPlaceholder}
      leftSection={ENTRY_TEXTS.currency}
      value={text}
      onChange={(event) => setText(event.currentTarget.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
      }}
    />
  );
}

function GoalItem({
  row,
  month,
  onEdit,
}: {
  row: GoalRow;
  month: YearMonth;
  onEdit(goal: GoalView): void;
}) {
  const { setGoalDone } = useSpace();
  return (
    <li className="dunari-goal" data-met={row.met ? '' : undefined}>
      <button
        type="button"
        className="dunari-goal-head"
        onClick={() => onEdit(row.goal)}
      >
        <span aria-hidden className="dunari-goal-badge">
          <IconPigMoney size={ICON_SIZE.md} />
        </span>
        <span className="dunari-ledger-name">
          <strong>{row.goal.name}</strong>
          <small>{goalRule(row.goal)}</small>
        </span>
        <span className="dunari-figure">{formatCents(row.targetCents)}</span>
      </button>
      <div
        className="dunari-meter"
        role="progressbar"
        aria-label={row.goal.name}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={row.percent}
        style={{ '--fill': row.percent / 100 } as CSSProperties}
      >
        <span />
      </div>
      <div className="dunari-goal-foot">
        <DoneField key={`${month}:${row.doneCents}`} row={row} month={month} />
        {row.met ? (
          <p className="dunari-goal-state" data-met="">
            <IconCheck aria-hidden size={ICON_SIZE.sm} />
            {GOAL_TEXTS.met}
          </p>
        ) : (
          <>
            <p className="dunari-goal-state">
              {GOAL_TEXTS.remaining} {formatCents(row.remainingCents)}
            </p>
            {row.targetCents > 0 && (
              <button
                type="button"
                className="dunari-link"
                onClick={() => setGoalDone(row.goal.id, month, row.targetCents)}
              >
                {GOAL_TEXTS.markDone}
              </button>
            )}
          </>
        )}
      </div>
    </li>
  );
}

export function GoalsPage({ month, onMonth }: PeriodProps) {
  const { goals, contributions, incomes, expenses } = useSpace();
  const { target, open, close } = useEntryTarget<GoalView>();
  const list = useListMotion<HTMLUListElement>();
  const rows = monthGoals(goals, contributions, incomes, month);
  const totals = goalTotals(rows);
  const summary = monthSummary(expenses, incomes, month);
  const year = yearGoals(goals, contributions, incomes, yearOf(month));

  return (
    <>
      <PageHeader
        title={GOAL_TEXTS.screen}
        nav={
          <StepNav
            label={monthLabel(month)}
            previous={SCREEN_TEXTS.previousMonth}
            next={SCREEN_TEXTS.nextMonth}
            onStep={(direction) => onMonth(addMonths(month, direction))}
          />
        }
        action={
          <Button
            leftSection={<IconPlus aria-hidden size={ICON_SIZE.md} />}
            size="md"
            onClick={() => open()}
          >
            {GOAL_TEXTS.newGoal}
          </Button>
        }
      />

      <div className="dunari-grid" data-layout="stats">
        <StatCard
          label={GOAL_TEXTS.planned}
          cents={totals.plannedCents}
          tone="accent"
          icon={IconTarget}
        />
        <StatCard
          label={GOAL_TEXTS.done}
          cents={totals.doneCents}
          tone="positive"
          icon={IconPigMoney}
        />
        <StatCard
          label={GOAL_TEXTS.afterGoals}
          cents={leftAfterGoals(summary.balanceCents, rows)}
          tone="balance"
          icon={IconScale}
        />
      </div>

      <div className="dunari-grid" data-layout="ledger">
        <Card
          title={`${GOAL_TEXTS.ofMonth} ${monthLabel(month)}`}
          action={
            <span className="dunari-caption">
              {totals.percent}% {GOAL_TEXTS.ofPlanned}
            </span>
          }
        >
          {rows.length === 0 && (
            <p className="dunari-goal-lead">{GOAL_TEXTS.noGoalsLead}</p>
          )}
          <ul ref={list} className="dunari-goals">
            {rows.map((row) => (
              <GoalItem
                key={row.goal.id}
                row={row}
                month={month}
                onEdit={open}
              />
            ))}
          </ul>
          <button type="button" className="dunari-add" onClick={() => open()}>
            <IconPlus aria-hidden size={ICON_SIZE.sm} />
            {GOAL_TEXTS.add}
          </button>
        </Card>

        <Card
          title={GOAL_TEXTS.overYear}
          action={
            <span className="dunari-key">
              <i data-kind="planned" /> {GOAL_TEXTS.plannedShort}
              <i data-kind="done" /> {GOAL_TEXTS.doneShort}
            </span>
          }
        >
          <PairedBars
            kinds={['planned', 'done']}
            rows={year.map((row) => ({
              label: shortMonth(row.month).charAt(0),
              first: row.plannedCents,
              second: row.doneCents,
            }))}
          />
          <VisuallyHidden>
            <table>
              <caption>{GOAL_TEXTS.overYear}</caption>
              <thead>
                <tr>
                  <th scope="col">{SCREEN_TEXTS.month}</th>
                  <th scope="col">{GOAL_TEXTS.plannedShort}</th>
                  <th scope="col">{GOAL_TEXTS.doneShort}</th>
                </tr>
              </thead>
              <tbody>
                {year.map((row) => (
                  <tr key={row.month}>
                    <th scope="row">{monthName(row.month)}</th>
                    <td>{formatCents(row.plannedCents)}</td>
                    <td>{formatCents(row.doneCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </VisuallyHidden>
        </Card>
      </div>

      <GoalModal
        opened={target.opened}
        turn={target.turn}
        month={month}
        incomeCents={summary.incomeCents}
        goal={target.item}
        onClose={close}
      />
    </>
  );
}
