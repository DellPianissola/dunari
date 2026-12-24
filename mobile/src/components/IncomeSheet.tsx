import type { IncomeView } from '@dunari/core/api/spaces';
import {
  buildIncome,
  emptyIncomeForm,
  ENTRY_TEXTS,
  incomeFormOf,
} from '@dunari/core/lib/entryForms';
import { isShared, spenderOptions } from '@dunari/core/lib/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import {
  AmountField,
  EntryForm,
  EntrySheet,
  NameField,
  useFormValues,
} from './EntrySheet';
import { FieldCell, FieldRow } from './FieldRow';
import { Select } from './Select';

interface Props {
  visible: boolean;
  income: IncomeView | null;
  month: YearMonth;
  onClose: () => void;
}

export function IncomeSheet({ visible, income, month, onClose }: Props) {
  return (
    <EntrySheet
      visible={visible}
      title={income ? ENTRY_TEXTS.editIncome : ENTRY_TEXTS.newIncome}
      targetId={income?.id ?? null}
      onClose={onClose}
    >
      <IncomeForm income={income} month={month} onClose={onClose} />
    </EntrySheet>
  );
}

function IncomeForm({ income, month, onClose }: Omit<Props, 'visible'>) {
  const { space, saveIncome, removeIncome } = useSpace();
  const { values, set } = useFormValues(() =>
    income ? incomeFormOf(income) : emptyIncomeForm(),
  );

  return (
    <EntryForm
      built={buildIncome(values, income?.month ?? month)}
      onSave={(fields) => saveIncome(income?.id ?? null, fields)}
      onRemove={income ? () => removeIncome(income.id) : undefined}
      onClose={onClose}
    >
      <FieldRow>
        <FieldCell wide>
          <NameField
            value={values.name}
            onChangeText={(name) => set({ name })}
            placeholder={ENTRY_TEXTS.incomePlaceholder}
          />
        </FieldCell>
        <FieldCell>
          <AmountField
            label={ENTRY_TEXTS.amount}
            value={values.amount}
            onChangeText={(amount) => set({ amount })}
          />
        </FieldCell>
      </FieldRow>
      {isShared(space) ? (
        <Select
          label={ENTRY_TEXTS.receivedBy}
          options={spenderOptions(space.members)}
          value={values.memberId}
          onChange={(memberId) => set({ memberId })}
        />
      ) : null}
    </EntryForm>
  );
}
