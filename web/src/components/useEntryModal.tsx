import type { ExpenseView, IncomeView } from '@dunari/contracts/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import { BulkExpensesModal } from './BulkExpensesModal';
import { Targeted, useEntryTarget } from './entryTarget';
import { ExpenseModal } from './ExpenseModal';
import { IncomeModal } from './IncomeModal';

export function useEntryModal(month: YearMonth) {
  const expense = useEntryTarget<ExpenseView>();
  const income = useEntryTarget<IncomeView>();

  return {
    openExpense: expense.open,
    openIncome: income.open,
    modal: (
      <>
        <Targeted target={expense}>
          {({ opened, item, turn }) => (
            <>
              <BulkExpensesModal
                opened={opened && !item}
                turn={turn}
                month={month}
                onClose={expense.close}
              />
              <ExpenseModal
                opened={opened}
                turn={turn}
                month={month}
                expense={item}
                onClose={expense.close}
              />
            </>
          )}
        </Targeted>
        <Targeted target={income}>
          {({ opened, item, turn }) => (
            <IncomeModal
              opened={opened}
              turn={turn}
              month={month}
              income={item}
              onClose={income.close}
            />
          )}
        </Targeted>
      </>
    ),
  };
}
