import type { ExpenseView } from '@dunari/core/api/spaces';
import {
  buildExpense,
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
      title={ENTRY_TEXTS.editExpense}
      targetId={expense?.id ?? null}
      onClose={onClose}
    >
      {expense ? (
        <ExpenseForm expense={expense} month={month} onClose={onClose} />
      ) : null}
    </EntrySheet>
  );
}

interface FormProps extends Omit<Props, 'visible'> {
  expense: ExpenseView;
}

function ExpenseForm({ expense, month, onClose }: FormProps) {
  const { saveExpense, removeExpense } = useSpace();
  const { values, set } = useFormValues(() => expenseFormOf(expense));

  return (
    <EntryForm
      built={buildExpense(values, month, expense)}
      onSave={(fields) => saveExpense(expense, fields, month)}
      onRemove={() => removeExpense(expense.id)}
      onClose={onClose}
    >
      <ExpenseFields values={values} set={set} expense={expense} />
    </EntryForm>
  );
}
