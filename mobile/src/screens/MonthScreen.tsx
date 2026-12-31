import type { ExpenseView, IncomeView } from '@dunari/core/api/spaces';
import type { BudgetRow } from '@dunari/core/lib/budgets';
import { GOAL_TEXTS, goalsOfMonth } from '@dunari/core/lib/goals';
import { isShared, monthEntries, monthSummary } from '@dunari/core/lib/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import {
  featuredObjective,
  OBJECTIVE_TEXTS,
  objectiveProgress,
  objectiveRows,
} from '@dunari/core/lib/objectives';
import { byPaymentMethod } from '@dunari/core/lib/paymentMethods';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { AccumulatedCard } from '../components/AccumulatedCard';
import { BiggestExpenses } from '../components/BiggestExpenses';
import { BudgetList } from '../components/BudgetList';
import { Card, MutedLine } from '../components/Card';
import { CategoryBreakdown } from '../components/CategoryBreakdown';
import { IncomeList } from '../components/IncomeList';
import { Meter } from '../components/Meter';
import { MonthNavigator } from '../components/MonthNavigator';
import { NextPaymentCard } from '../components/NextPaymentCard';
import { ScreenScroll } from '../components/ScreenScroll';
import { PaymentBreakdown } from '../components/PaymentBreakdown';
import { SpenderBreakdown } from '../components/SpenderBreakdown';
import { SummaryTiles } from '../components/SummaryTiles';
import { useTheme } from '../theme/theme';
import { useMoney } from '@dunari/core/sync/hiddenValues';

interface Props {
  month: YearMonth;
  onMonth: (month: YearMonth) => void;
  onEditIncome: (income: IncomeView) => void;
  onEditExpense: (expense: ExpenseView) => void;
  onOpening: () => void;
  onAddBudget: () => void;
  onEditBudget: (row: BudgetRow) => void;
}

export function MonthScreen({
  month,
  onMonth,
  onEditIncome,
  onEditExpense,
  onOpening,
  onAddBudget,
  onEditBudget,
}: Props) {
  const { space, expenses, incomes, paymentMethods } = useFilteredSpace();
  const { colors } = useTheme();
  const money = useMoney();
  const ledger = useSpace();
  const { leftCents } = goalsOfMonth(ledger, month);
  const featured = featuredObjective(
    objectiveRows(ledger.objectives, ledger.deposits),
  );
  const paid = byPaymentMethod(monthEntries(expenses, month), paymentMethods);

  return (
    <ScreenScroll
      order={month}
      navigator={<MonthNavigator month={month} onChange={onMonth} />}
    >
      <AccumulatedCard month={month} onOpening={onOpening} />
      <SummaryTiles
        summary={monthSummary(expenses, incomes, month)}
        balanceLabel={SCREEN_TEXTS.balance}
        after={{ label: GOAL_TEXTS.afterGoals, cents: leftCents }}
      />
      {featured ? (
        <Card title={OBJECTIVE_TEXTS.panel} aside={`${featured.percent}%`}>
          <MutedLine
            text={`${featured.objective.name} · ${objectiveProgress(featured, money)}`}
          />
          <Meter
            label={featured.objective.name}
            percent={featured.percent}
            color={featured.reached ? colors.positive : colors.accent}
          />
        </Card>
      ) : null}
      <CategoryBreakdown month={month} />
      <BudgetList month={month} onAdd={onAddBudget} onEdit={onEditBudget} />
      {paid.length > 0 ? <PaymentBreakdown month={month} paid={paid} /> : null}
      {isShared(space) ? (
        <SpenderBreakdown month={month} />
      ) : (
        <BiggestExpenses month={month} onEdit={onEditExpense} />
      )}
      <IncomeList month={month} onEdit={onEditIncome} />
      <NextPaymentCard onEdit={onEditExpense} />
    </ScreenScroll>
  );
}
