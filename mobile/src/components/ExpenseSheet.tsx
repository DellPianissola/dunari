import type { ExpenseView } from '@dunari/core/api/spaces';
import {
  buildExpense,
  ENTRY_TEXTS,
  type ExpenseFormValues,
  expenseFormOf,
  statementNote,
} from '@dunari/core/lib/entryForms';
import type { YearMonth } from '@dunari/core/lib/month';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { MutedLine } from './Card';
import { EntryForm, EntrySheet, useFormValues } from './EntrySheet';
import { ExpenseFields } from './ExpenseFields';
import { type Pending, useQuickCreate } from './QuickCreate';

interface Props {
  visible: boolean;
  expense: ExpenseView | null;
  month: YearMonth;
  onClose: () => void;
}

export function ExpenseSheet({ visible, expense, month, onClose }: Props) {
  const create = useQuickCreate<ExpenseFormValues>(
    visible,
    ENTRY_TEXTS.editExpense,
  );
  return (
    <EntrySheet
      visible={visible}
      {...create.sheet}
      targetId={expense?.id ?? null}
      onClose={onClose}
    >
      {create.form ??
        (expense ? (
          <ExpenseForm
            expense={expense}
            month={month}
            draft={create.draft}
            onCreate={create.open}
            onClose={onClose}
          />
        ) : null)}
    </EntrySheet>
  );
}

interface FormProps extends Omit<Props, 'visible'> {
  expense: ExpenseView;
  draft: ExpenseFormValues | null;
  onCreate: (pending: Pending<ExpenseFormValues>) => void;
}

function ExpenseForm({ expense, month, draft, onCreate, onClose }: FormProps) {
  const { paymentMethods, saveExpense, removeExpense } = useSpace();
  const { values, set } = useFormValues(() => draft ?? expenseFormOf(expense));

  const built = buildExpense(values, month, expense, paymentMethods);
  const note = statementNote(built, month, expense);

  return (
    <EntryForm
      built={built}
      onSave={(fields) => saveExpense(expense, fields, month)}
      onRemove={() => removeExpense(expense.id)}
      onClose={onClose}
    >
      <ExpenseFields
        values={values}
        month={month}
        set={set}
        expense={expense}
        onCreate={(kind, patch) =>
          onCreate({
            kind,
            draft: values,
            filled: (kept, id) => ({ ...kept, ...patch(id) }),
          })
        }
      />
      {note ? <MutedLine text={note} /> : null}
    </EntryForm>
  );
}
