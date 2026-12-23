import type { ExpenseView } from '@dunari/core/api/spaces';
import {
  buildExpense,
  emptyExpenseForm,
  ENTRY_TEXTS,
  expenseFormOf,
} from '@dunari/core/lib/entryForms';
import type { YearMonth } from '@dunari/core/lib/month';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { EntryForm, EntrySheet, useFormValues } from './EntrySheet';
import { ExpenseFields } from './ExpenseFields';

interface Props {
  visible: boolean;
  expense: ExpenseView | null;
  month: YearMonth;
  onClose: () => void;
}

export function ExpenseSheet({ visible, expense, month, onClose }: Props) {
  return (
    <EntrySheet
      visible={visible}
      title={expense ? ENTRY_TEXTS.editExpense : ENTRY_TEXTS.newExpense}
      targetId={expense?.id ?? null}
      onClose={onClose}
    >
      <ExpenseForm expense={expense} month={month} onClose={onClose} />
    </EntrySheet>
  );
}

function ExpenseForm({ expense, month, onClose }: Omit<Props, 'visible'>) {
  const { saveExpense, removeExpense } = useSpace();
  const { values, set } = useFormValues(() =>
    expense ? expenseFormOf(expense) : emptyExpenseForm(),
  );

  return (
    <EntryForm
      built={buildExpense(values, month, expense)}
      onSave={(fields) => saveExpense(expense, fields, month)}
      onRemove={expense ? () => removeExpense(expense.id) : undefined}
      onClose={onClose}
    >
      <ExpenseFields values={values} set={set} expense={expense} />
    </EntryForm>
  );
}
