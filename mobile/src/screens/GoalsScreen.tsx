import { useDeferredValue } from 'react';
import { StyleSheet } from 'react-native';
import type { GoalView, ObjectiveView } from '@dunari/contracts/ledger';
import { GOAL_TEXTS, goalsOfMonth, yearGoals } from '@dunari/core/lib/goals';
import { type YearMonth, yearOf } from '@dunari/core/lib/month';
import { OBJECTIVE_TEXTS, objectiveRows } from '@dunari/core/lib/objectives';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { Button } from '../components/Button';
import { Card, MutedLine } from '../components/Card';
import { MonthBars } from '../components/charts/MonthBars';
import { GoalRow } from '../components/GoalRow';
import { MonthNavigator } from '../components/MonthNavigator';
import { ObjectiveRow } from '../components/ObjectiveRow';
import { Rows } from '../components/Rows';
import { ScreenScroll } from '../components/ScreenScroll';
import {
  balanceColor,
  StatTile,
  TileRow,
  TileStack,
} from '../components/StatTile';
import { SPACING, useTheme } from '../theme/theme';

interface Props {
  month: YearMonth;
  onMonth: (month: YearMonth) => void;
  onAddGoal: () => void;
  onEditGoal: (goal: GoalView) => void;
  onAddObjective: () => void;
  onEditObjective: (objective: ObjectiveView) => void;
  onDeposit: (objective: ObjectiveView) => void;
}

export function GoalsScreen({
  month,
  onMonth,
  onAddGoal,
  onEditGoal,
  onAddObjective,
  onEditObjective,
  onDeposit,
}: Props) {
  const shown = useDeferredValue(month);
  const { colors } = useTheme();
  const ledger = useSpace();
  const { rows, totals, leftCents } = goalsOfMonth(ledger, shown);
  const objectives = objectiveRows(ledger.objectives, ledger.deposits);

  return (
    <ScreenScroll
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
        title={GOAL_TEXTS.ofMonth}
        info={GOAL_TEXTS.lead}
        footer={
          <Button
            label={GOAL_TEXTS.add}
            onPress={onAddGoal}
            variant="quiet"
            icon="plus"
          />
        }
        aside={totals.plannedCents > 0 ? `${totals.percent}%` : undefined}
      >
        <Rows
          style={styles.rows}
          empty={<MutedLine text={GOAL_TEXTS.noGoals} />}
        >
          {rows.map((row) => (
            <GoalRow
              key={row.goal.id}
              row={row}
              month={shown}
              onEdit={onEditGoal}
            />
          ))}
        </Rows>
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
            yearOf(shown),
          ).map((row) => ({
            month: row.month,
            cents: [row.plannedCents, row.doneCents],
          }))}
        />
      </Card>
      <Card
        title={OBJECTIVE_TEXTS.section}
        info={OBJECTIVE_TEXTS.lead}
        footer={
          <Button
            label={OBJECTIVE_TEXTS.add}
            onPress={onAddObjective}
            variant="quiet"
            icon="plus"
          />
        }
      >
        <Rows
          style={styles.rows}
          empty={<MutedLine text={OBJECTIVE_TEXTS.none} />}
        >
          {objectives.map((row) => (
            <ObjectiveRow
              key={row.objective.id}
              row={row}
              onEdit={onEditObjective}
              onDeposit={onDeposit}
            />
          ))}
        </Rows>
      </Card>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  rows: {
    gap: SPACING[4],
  },
});
