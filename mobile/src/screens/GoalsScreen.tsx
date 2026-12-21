import type { GoalView } from '@dunari/contracts/ledger';
import { GOAL_TEXTS, goalsOfMonth, yearGoals } from '@dunari/core/lib/goals';
import { monthLabel, type YearMonth, yearOf } from '@dunari/core/lib/month';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { Button } from '../components/Button';
import { Card, MutedLine } from '../components/Card';
import { MonthBars } from '../components/charts/MonthBars';
import { GoalRow } from '../components/GoalRow';
import { MonthNavigator } from '../components/MonthNavigator';
import { ScreenScroll } from '../components/ScreenScroll';
import {
  balanceColor,
  StatTile,
  TileRow,
  TileStack,
} from '../components/StatTile';
import { useTheme } from '../theme/theme';

interface Props {
  title: string;
  month: YearMonth;
  onMonth: (month: YearMonth) => void;
  onAddGoal: () => void;
  onEditGoal: (goal: GoalView) => void;
}

export function GoalsScreen({
  title,
  month,
  onMonth,
  onAddGoal,
  onEditGoal,
}: Props) {
  const { colors } = useTheme();
  const ledger = useSpace();
  const { rows, totals, leftCents } = goalsOfMonth(ledger, month);

  return (
    <ScreenScroll
      title={title}
      navigator={<MonthNavigator month={month} onChange={onMonth} />}
      filtered={false}
    >
      <TileStack>
        <TileRow>
          <StatTile
            label={GOAL_TEXTS.plannedShort}
            cents={totals.plannedCents}
            color={colors.accent}
            icon="target"
          />
          <StatTile
            label={GOAL_TEXTS.done}
            cents={totals.doneCents}
            color={colors.positive}
            icon="piggy-bank-outline"
          />
        </TileRow>
        <TileRow>
          <StatTile
            label={GOAL_TEXTS.afterGoals}
            cents={leftCents}
            color={balanceColor(leftCents, colors)}
            icon="scale-balance"
          />
        </TileRow>
      </TileStack>
      <Card
        title={`${GOAL_TEXTS.ofMonth} ${monthLabel(month)}`}
        aside={
          rows.length ? `${totals.percent}% ${GOAL_TEXTS.ofPlanned}` : undefined
        }
      >
        {rows.length === 0 ? <MutedLine text={GOAL_TEXTS.noGoalsLead} /> : null}
        {rows.map((row) => (
          <GoalRow
            key={row.goal.id}
            row={row}
            month={month}
            onEdit={onEditGoal}
          />
        ))}
        <Button
          label={GOAL_TEXTS.add}
          onPress={onAddGoal}
          variant="quiet"
          icon="plus"
        />
      </Card>
      <Card title={GOAL_TEXTS.overYear}>
        <MonthBars
          title={GOAL_TEXTS.overYear}
          series={[
            { label: GOAL_TEXTS.plannedShort, color: colors.accent },
            { label: GOAL_TEXTS.doneShort, color: colors.positive },
          ]}
          rows={yearGoals(
            ledger.goals,
            ledger.contributions,
            ledger.incomes,
            yearOf(month),
          ).map((row) => ({
            month: row.month,
            cents: [row.plannedCents, row.doneCents],
          }))}
        />
      </Card>
    </ScreenScroll>
  );
}
