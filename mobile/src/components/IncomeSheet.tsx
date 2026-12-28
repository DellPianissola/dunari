import type { IncomeView } from '@dunari/core/api/spaces';
import {
  buildIncome,
  ENTRY_TEXTS,
  incomeFormOf,
} from '@dunari/core/lib/entryForms';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { EntryForm, EntrySheet, useFormValues } from './EntrySheet';
import { IncomeFields } from './IncomeFields';

interface Props {
  visible: boolean;
  income: IncomeView | null;
  onClose: () => void;
}

export function IncomeSheet({ visible, income, onClose }: Props) {
  return (
    <EntrySheet
      visible={visible}
      title={ENTRY_TEXTS.editIncome}
      targetId={income?.id ?? null}
      onClose={onClose}
    >
      {income ? <IncomeForm income={income} onClose={onClose} /> : null}
    </EntrySheet>
  );
}

function IncomeForm({
  income,
  onClose,
}: {
  income: IncomeView;
  onClose: () => void;
}) {
  const { saveIncome, removeIncome } = useSpace();
  const { values, set } = useFormValues(() => incomeFormOf(income));

  return (
    <EntryForm
      built={buildIncome(values, income.month)}
      onSave={(fields) => saveIncome(income.id, fields)}
      onRemove={() => removeIncome(income.id)}
      onClose={onClose}
    >
      <IncomeFields values={values} set={set} />
    </EntryForm>
  );
}
