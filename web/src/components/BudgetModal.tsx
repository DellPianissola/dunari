import { type FormEvent, useState } from 'react';
import { Modal } from '@mantine/core';
import {
  BUDGET_TEXTS,
  type BudgetFormValues,
  type BudgetRow,
  budgetChoices,
  budgetFormOf,
  budgetLabels,
  buildBudget,
  emptyBudgetForm,
} from '@dunari/core/lib/budgets';
import { isPastEdit } from '@dunari/core/lib/goals';
import { monthOf, type YearMonth } from '@dunari/core/lib/month';
import { shareRoom } from '@dunari/core/lib/incomeShare';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { categoryChoices } from './CategoryIcon';
import { ChoiceGroup, EntryFooter } from './EntryFormParts';
import { RepeatFields, RuleFields } from './RuleFields';

interface FormProps {
  month: YearMonth;
  row: BudgetRow | null;
  onClose(): void;
}

function BudgetForm({ month, row, onClose }: FormProps) {
  const ledger = useSpace();
  const { categories, budgets, setBudget, clearBudget } = ledger;
  const [values, setValues] = useState<BudgetFormValues>(() =>
    row
      ? budgetFormOf(row.budget, month)
      : emptyBudgetForm(month, budgetChoices(categories, budgets, month)),
  );
  const set = (patch: Partial<BudgetFormValues>) =>
    setValues((current) => ({ ...current, ...patch }));
  const past = isPastEdit(row !== null, month, monthOf(new Date()));
  const built = buildBudget(
    values,
    month,
    shareRoom(ledger, month, { categoryId: values.categoryId }, past),
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!('fields' in built)) return;
    setBudget(built.fields, month);
    onClose();
  }

  return (
    <form className="dunari-form" onSubmit={submit} noValidate>
      {!row && (
        <ChoiceGroup
          legend={BUDGET_TEXTS.category}
          options={categoryChoices(budgetChoices(categories, budgets, month))}
          value={values.categoryId}
          onChange={(categoryId) => set({ categoryId })}
        />
      )}
      <RuleFields
        label={BUDGET_TEXTS.amount}
        hint={BUDGET_TEXTS.amountHint}
        fixed={values.fixed}
        percent={values.percent}
        autoFocus
        onChange={set}
      />

      <RepeatFields
        month={month}
        past={past}
        original={row?.budget ?? null}
        repeat={values.repeat}
        until={values.until}
        onChange={set}
      />

      <EntryFooter
        missing={'missing' in built ? built.missing : null}
        labels={budgetLabels(past, month)}
        onRemove={
          row
            ? () => {
                clearBudget(row.budget, month);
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

export function BudgetModal({ opened, turn, ...form }: Props) {
  return (
    <Modal
      opened={opened}
      onClose={form.onClose}
      title={
        form.row
          ? `${BUDGET_TEXTS.editBudget}: ${form.row.category.name}`
          : BUDGET_TEXTS.newBudget
      }
      centered
    >
      <BudgetForm key={turn} {...form} />
    </Modal>
  );
}
