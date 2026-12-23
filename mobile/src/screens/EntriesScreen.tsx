import type { ExpenseView, IncomeView } from '@dunari/core/api/spaces';
import { BULK_TEXTS } from '@dunari/core/lib/bulkEntries';
import { ENTRY_TEXTS } from '@dunari/core/lib/entryForms';
import type { YearMonth } from '@dunari/core/lib/month';
import { Button } from '../components/Button';
import { ExpenseList } from '../components/ExpenseList';
import { IncomeList } from '../components/IncomeList';
import { MonthNavigator } from '../components/MonthNavigator';
import { ScreenScroll } from '../components/ScreenScroll';

interface Props {
  title: string;
  month: YearMonth;
  onMonth: (month: YearMonth) => void;
  onAddExpense: () => void;
  onAddExpenses: () => void;
  onEditExpense: (expense: ExpenseView) => void;
  onAddIncome: () => void;
  onEditIncome: (income: IncomeView) => void;
}

export function EntriesScreen({
  title,
  month,
  onMonth,
  onAddExpense,
  onAddExpenses,
  onEditExpense,
  onAddIncome,
  onEditIncome,
}: Props) {
  return (
    <ScreenScroll
      title={title}
      navigator={<MonthNavigator month={month} onChange={onMonth} />}
    >
      <Button
        label={ENTRY_TEXTS.newExpense}
        onPress={onAddExpense}
        icon="plus"
      />
      <Button
        label={BULK_TEXTS.open}
        onPress={onAddExpenses}
        variant="quiet"
        icon="playlist-plus"
      />
      <ExpenseList month={month} onEdit={onEditExpense} />
      <IncomeList month={month} onAdd={onAddIncome} onEdit={onEditIncome} />
    </ScreenScroll>
  );
}
