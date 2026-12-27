import { useDeferredValue } from 'react';
import type { ExpenseView, IncomeView } from '@dunari/core/api/spaces';
import type { YearMonth } from '@dunari/core/lib/month';
import type { BudgetRow } from '@dunari/core/lib/budgets';
import { BudgetList } from '../components/BudgetList';
import { EntriesSummary } from '../components/EntriesSummary';
import { ExpenseList } from '../components/ExpenseList';
import { IncomeList } from '../components/IncomeList';
import { MonthNavigator } from '../components/MonthNavigator';
import { ScreenScroll } from '../components/ScreenScroll';

interface Props {
  month: YearMonth;
  onMonth: (month: YearMonth) => void;
  onAddExpense: () => void;
  onEditExpense: (expense: ExpenseView) => void;
  onAddIncome: () => void;
  onEditIncome: (income: IncomeView) => void;
  onAddBudget: () => void;
  onEditBudget: (row: BudgetRow) => void;
}

export function EntriesScreen({
  month,
  onMonth,
  onAddExpense,
  onEditExpense,
  onAddIncome,
  onEditIncome,
  onAddBudget,
  onEditBudget,
}: Props) {
  const shown = useDeferredValue(month);

  return (
    <ScreenScroll
      navigator={<MonthNavigator month={month} onChange={onMonth} />}
      pinned={<EntriesSummary month={month} onAdd={onAddExpense} />}
    >
      <ExpenseList month={shown} onEdit={onEditExpense} />
      <IncomeList month={shown} onAdd={onAddIncome} onEdit={onEditIncome} />
      <BudgetList month={shown} onAdd={onAddBudget} onEdit={onEditBudget} />
    </ScreenScroll>
  );
}
