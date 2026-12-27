import {
  BUDGET_TEXTS,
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
import { useTheme } from '../theme/theme';
import { categoryOptions } from './categoryIcons';
import { EntryForm, EntrySheet, useFormValues } from './EntrySheet';
import { RepeatFields, RuleFields } from './RuleFields';
import { Select } from './Select';

interface Props {
  visible: boolean;
  row: BudgetRow | null;
  month: YearMonth;
  onClose: () => void;
}

export function BudgetSheet({ visible, row, month, onClose }: Props) {
  return (
    <EntrySheet
      visible={visible}
      title={
        row
          ? `${BUDGET_TEXTS.editBudget}: ${row.category.name}`
          : BUDGET_TEXTS.newBudget
      }
      targetId={row?.budget.id ?? null}
      onClose={onClose}
    >
      <BudgetForm row={row} month={month} onClose={onClose} />
    </EntrySheet>
  );
}

function BudgetForm({ row, month, onClose }: Omit<Props, 'visible'>) {
  const { name: theme } = useTheme();
  const ledger = useSpace();
  const { categories, budgets, setBudget, clearBudget } = ledger;
  const { values, set } = useFormValues(() =>
    row
      ? budgetFormOf(row.budget, month)
      : emptyBudgetForm(month, budgetChoices(categories, budgets, month)),
  );
  const past = isPastEdit(row !== null, month, monthOf(new Date()));

  return (
    <EntryForm
      built={buildBudget(
        values,
        month,
        shareRoom(ledger, month, { categoryId: values.categoryId }, past),
      )}
      labels={budgetLabels(past, month)}
      onSave={(saved) => setBudget(saved, month)}
      onRemove={row ? () => clearBudget(row.budget, month) : undefined}
      onClose={onClose}
    >
      {row ? null : (
        <Select
          label={BUDGET_TEXTS.category}
          options={categoryOptions(
            budgetChoices(categories, budgets, month),
            theme,
          )}
          value={values.categoryId}
          onChange={(categoryId) => set({ categoryId })}
        />
      )}
      <RuleFields
        label={BUDGET_TEXTS.amount}
        hint={BUDGET_TEXTS.amountHint}
        fixed={values.fixed}
        percent={values.percent}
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
    </EntryForm>
  );
}
