import type { ExpenseView, IncomeView } from '@dunari/core/api/spaces';
import { GOAL_TEXTS, goalsOfMonth } from '@dunari/core/lib/goals';
import { isShared, monthSummary } from '@dunari/core/lib/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { AccumulatedCard } from '../components/AccumulatedCard';
import { BiggestExpenses } from '../components/BiggestExpenses';
import { CategoryBreakdown } from '../components/CategoryBreakdown';
import { IncomeList } from '../components/IncomeList';
import { MonthNavigator } from '../components/MonthNavigator';
import { NextPaymentCard } from '../components/NextPaymentCard';
import { ScreenScroll } from '../components/ScreenScroll';
import { SpenderBreakdown } from '../components/SpenderBreakdown';
import { SummaryTiles } from '../components/SummaryTiles';

interface Props {
  title: string;
  month: YearMonth;
  onMonth: (month: YearMonth) => void;
  onAddIncome: () => void;
  onEditIncome: (income: IncomeView) => void;
  onEditExpense: (expense: ExpenseView) => void;
}

export function MonthScreen({
  title,
  month,
  onMonth,
  onAddIncome,
  onEditIncome,
  onEditExpense,
}: Props) {
  const { space, expenses, incomes } = useFilteredSpace();
  const { leftCents } = goalsOfMonth(useSpace(), month);

  return (
    <ScreenScroll
      title={title}
      navigator={<MonthNavigator month={month} onChange={onMonth} />}
    >
      <AccumulatedCard month={month} />
      <SummaryTiles
        summary={monthSummary(expenses, incomes, month)}
        balanceLabel={SCREEN_TEXTS.balance}
        after={{ label: GOAL_TEXTS.afterGoals, cents: leftCents }}
      />
      <CategoryBreakdown month={month} />
      {isShared(space) ? (
        <SpenderBreakdown month={month} />
      ) : (
        <BiggestExpenses month={month} onEdit={onEditExpense} />
      )}
      <IncomeList month={month} onAdd={onAddIncome} onEdit={onEditIncome} />
      <NextPaymentCard onEdit={onEditExpense} />
    </ScreenScroll>
  );
}
