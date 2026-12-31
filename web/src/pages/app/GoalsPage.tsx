import { useState } from 'react';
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
  doneChange,
  goalCaption,
  goalsOfMonth,
  yearGoals,
} from '@dunari/core/lib/goals';
import { formatAmount } from '@dunari/core/lib/money';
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
import { Cents } from '../../components/Cents';
import { PairedBars } from '../../components/charts';
import { GoalModal } from '../../components/GoalModal';
import { Meter } from '../../components/Meter';
import { MotionList } from '../../components/MotionList';
import { StepNav } from '../../components/MonthNav';
import { Card, PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { Targeted, useEntryTarget } from '../../components/entryTarget';
import { ICON_SIZE } from '../../theme';
import type { PeriodProps } from './MonthHeader';
import { ObjectivesCard } from './ObjectivesCard';
import { useHiddenValues, useMoney } from '@dunari/core/sync/hiddenValues';

function DoneField({ row, month }: { row: GoalRow; month: YearMonth }) {
  const { setGoalDone } = useSpace();
  const hidden = useHiddenValues();
  const saved = row.doneCents > 0 ? formatAmount(row.doneCents) : '';
  const [text, setText] = useState(saved);
  const [shown, setShown] = useState(saved);
  const [typing, setTyping] = useState(false);
  if (saved !== shown && !typing) {
    setShown(saved);
    setText(saved);
  }

  function commit() {
    setTyping(false);
    const change = doneChange(text, row.doneCents);
    if (!change) return;
    if ('invalid' in change) setText(saved);
    else setGoalDone(row.goal.id, month, change.cents);
  }

  return (
    <TextInput
      className="dunari-goal-done"
      aria-label={`${GOAL_TEXTS.doneLabel}: ${row.goal.name}`}
      inputMode="decimal"
      placeholder={ENTRY_TEXTS.amountPlaceholder}
      leftSection={ENTRY_TEXTS.currency}
      type={hidden ? 'password' : 'text'}
      value={text}
      onChange={(event) => {
        setTyping(true);
        setText(event.currentTarget.value);
      }}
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
  const money = useMoney();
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
          <small>{goalCaption(row.goal, money)}</small>
        </span>
        <span className="dunari-figure">
          <Cents value={row.targetCents} />
        </span>
      </button>
      <Meter label={row.goal.name} percent={row.percent} />
      <div className="dunari-goal-foot">
        <DoneField key={month} row={row} month={month} />
        {row.met ? (
          <p className="dunari-goal-state" data-met="">
            <IconCheck aria-hidden size={ICON_SIZE.sm} />
            {GOAL_TEXTS.met}
          </p>
        ) : (
          row.targetCents > 0 && (
            <button
              type="button"
              className="dunari-link"
              onClick={() => setGoalDone(row.goal.id, month, row.targetCents)}
            >
              {GOAL_TEXTS.markDone}
            </button>
          )
        )}
      </div>
    </li>
  );
}

export function GoalsPage({ month, onMonth }: PeriodProps) {
  const money = useMoney();
  const ledger = useSpace();
  const editing = useEntryTarget<GoalView>();
  const { rows, totals, incomeCents, leftCents } = goalsOfMonth(ledger, month);
  const year = yearGoals(
    ledger.goals,
    ledger.contributions,
    ledger.incomes,
    yearOf(month),
  );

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
            onClick={() => editing.open()}
          >
            {GOAL_TEXTS.newGoal}
          </Button>
        }
      />

      <div className="dunari-page">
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
            cents={leftCents}
            tone="balance"
            icon={IconScale}
          />
        </div>

        <div className="dunari-grid" data-layout="ledger">
          <Card
            title={GOAL_TEXTS.ofMonth}
            info={GOAL_TEXTS.lead}
            action={
              totals.plannedCents > 0 && (
                <span className="dunari-caption">
                  {totals.percent}% {GOAL_TEXTS.ofPlanned}
                </span>
              )
            }
          >
            <MotionList
              className="dunari-goals"
              order={month}
              empty={GOAL_TEXTS.noGoals}
            >
              {rows.map((row) => (
                <GoalItem
                  key={row.goal.id}
                  row={row}
                  month={month}
                  onEdit={editing.open}
                />
              ))}
            </MotionList>
            <button
              type="button"
              className="dunari-add"
              onClick={() => editing.open()}
            >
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
                title: monthName(row.month),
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
                      <td>{money(row.plannedCents)}</td>
                      <td>{money(row.doneCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </VisuallyHidden>
          </Card>
        </div>

        <ObjectivesCard month={month} />

        <Targeted target={editing}>
          {({ opened, turn, item }) => (
            <GoalModal
              opened={opened}
              turn={turn}
              month={month}
              incomeCents={incomeCents}
              goal={item}
              onClose={editing.close}
            />
          )}
        </Targeted>
      </div>
    </>
  );
}
