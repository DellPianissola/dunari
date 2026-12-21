import { useState } from 'react';
import type { ExpenseView, IncomeView } from '@dunari/contracts/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import { BulkExpensesModal } from './BulkExpensesModal';
import { ExpenseModal } from './ExpenseModal';
import { IncomeModal } from './IncomeModal';

interface Target<T> {
  opened: boolean;
  item: T | null;
  turn: number;
}

export function useEntryTarget<T>() {
  const [target, setTarget] = useState<Target<T>>({
    opened: false,
    item: null,
    turn: 0,
  });
  return {
    target,
    open: (item: T | null = null) =>
      setTarget(({ turn }) => ({ opened: true, item, turn: turn + 1 })),
    close: () => setTarget((current) => ({ ...current, opened: false })),
  };
}

export function useEntryModal(month: YearMonth) {
  const expense = useEntryTarget<ExpenseView>();
  const income = useEntryTarget<IncomeView>();

  return {
    openExpense: expense.open,
    openIncome: income.open,
    modal: (
      <>
        <BulkExpensesModal
          opened={expense.target.opened && !expense.target.item}
          turn={expense.target.turn}
          month={month}
          onClose={expense.close}
        />
        <ExpenseModal
          opened={expense.target.opened}
          turn={expense.target.turn}
          month={month}
          expense={expense.target.item}
          onClose={expense.close}
        />
        <IncomeModal
          opened={income.target.opened}
          turn={income.target.turn}
          month={month}
          income={income.target.item}
          onClose={income.close}
        />
      </>
    ),
  };
}
