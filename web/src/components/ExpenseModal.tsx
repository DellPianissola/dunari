import { type FormEvent, useState } from 'react';
import { Modal, SegmentedControl, TextInput } from '@mantine/core';
import type { ExpenseView } from '@dunari/contracts/ledger';
import { offeredCategories } from '@dunari/core/lib/categories';
import {
  amountLabel,
  asksFirstInstallment,
  buildExpense,
  emptyExpenseForm,
  ENTRY_TEXTS,
  type ExpenseFormValues,
  expenseFormOf,
  KIND_OPTIONS,
} from '@dunari/core/lib/entryForms';
import type { YearMonth } from '@dunari/core/lib/month';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { ICON_SIZE } from '../theme';
import { CategoryIcon, colorOf } from './CategoryIcon';
import {
  AmountInput,
  ChoiceGroup,
  EntryFooter,
  NameInput,
  SpenderChoices,
} from './EntryFormParts';

interface FormProps {
  month: YearMonth;
  expense: ExpenseView | null;
  onClose(): void;
}

function ExpenseForm({ month, expense, onClose }: FormProps) {
  const { categories, space, saveExpense, removeExpense } = useSpace();
  const [values, setValues] = useState<ExpenseFormValues>(() =>
    expense ? expenseFormOf(expense) : emptyExpenseForm(),
  );
  const set = (patch: Partial<ExpenseFormValues>) =>
    setValues((current) => ({ ...current, ...patch }));
  const built = buildExpense(values, month, expense);
  const missing = 'missing' in built ? built.missing : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!('fields' in built)) return;
    saveExpense(expense, built.fields, month);
    onClose();
  }

  return (
    <form className="dunari-form" onSubmit={submit} noValidate>
      <div className="dunari-form-row">
        <AmountInput
          label={amountLabel(values.kind)}
          value={values.amount}
          onChange={(amount) => set({ amount })}
        />
        <NameInput
          placeholder={ENTRY_TEXTS.expensePlaceholder}
          value={values.name}
          onChange={(name) => set({ name })}
        />
      </div>

      <ChoiceGroup
        legend={ENTRY_TEXTS.category}
        options={offeredCategories(categories, expense?.categoryId ?? null).map(
          (category) => ({
            value: category.id,
            label: category.name,
            tone: colorOf(category),
            icon: <CategoryIcon category={category} size={ICON_SIZE.sm} />,
          }),
        )}
        value={values.categoryId}
        onChange={(categoryId) => set({ categoryId })}
      />

      <SpenderChoices
        legend={ENTRY_TEXTS.spentBy}
        space={space}
        value={values.spentBy}
        onChange={(spentBy) => set({ spentBy })}
      />

      <fieldset>
        <legend>{ENTRY_TEXTS.kind}</legend>
        <SegmentedControl
          fullWidth
          data={KIND_OPTIONS}
          value={values.kind}
          onChange={(kind) => set({ kind: kind as ExpenseFormValues['kind'] })}
        />
      </fieldset>

      <div className="dunari-form-row">
        {values.kind === 'INSTALLMENT' && (
          <TextInput
            label={ENTRY_TEXTS.installments}
            inputMode="numeric"
            value={values.installments}
            onChange={(event) =>
              set({ installments: event.currentTarget.value })
            }
          />
        )}
        {asksFirstInstallment(values.kind, expense) && (
          <TextInput
            label={ENTRY_TEXTS.firstInstallment}
            inputMode="numeric"
            value={values.firstInstallment}
            onChange={(event) =>
              set({ firstInstallment: event.currentTarget.value })
            }
          />
        )}
        <TextInput
          label={ENTRY_TEXTS.day}
          inputMode="numeric"
          placeholder={ENTRY_TEXTS.optional}
          value={values.day}
          onChange={(event) => set({ day: event.currentTarget.value })}
        />
      </div>

      <EntryFooter
        missing={missing}
        onRemove={
          expense
            ? () => {
                removeExpense(expense.id);
                onClose();
              }
            : undefined
        }
      />
    </form>
  );
}

interface Props extends FormProps {
  opened: boolean;
  turn: number;
}

export function ExpenseModal({ opened, turn, ...form }: Props) {
  return (
    <Modal
      opened={opened}
      onClose={form.onClose}
      title={form.expense ? ENTRY_TEXTS.editExpense : ENTRY_TEXTS.newExpense}
      size="lg"
      centered
    >
      <ExpenseForm key={turn} {...form} />
    </Modal>
  );
}
