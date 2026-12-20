import { useState } from 'react';
import type { ExpenseView, IncomeView } from '@dunari/contracts/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import { ExpenseModal } from './ExpenseModal';
import { IncomeModal } from './IncomeModal';

interface Target<T> {
  opened: boolean;
  item: T | null;
  turn: number;
}

function useTarget<T>() {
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
  const expense = useTarget<ExpenseView>();
  const income = useTarget<IncomeView>();

  return {
    openExpense: expense.open,
    openIncome: income.open,
    modal: (
      <>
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
