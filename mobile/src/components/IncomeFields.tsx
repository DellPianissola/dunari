import {
  ENTRY_TEXTS,
  type IncomeFormValues,
} from '@dunari/core/lib/entryForms';
import { isShared, spenderOptions } from '@dunari/core/lib/ledger';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { AmountField, NameField } from './EntrySheet';
import { FieldCell, FieldRow } from './FieldRow';
import { Select } from './Select';

interface Props {
  values: IncomeFormValues;
  set: (patch: Partial<IncomeFormValues>) => void;
  autoFocus?: boolean;
}

export function IncomeFields({ values, set, autoFocus }: Props) {
  const { space } = useSpace();

  return (
    <>
      <FieldRow>
        <FieldCell wide>
          <NameField
            value={values.name}
            onChangeText={(name) => set({ name })}
            placeholder={ENTRY_TEXTS.incomePlaceholder}
            autoFocus={autoFocus}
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
    </>
  );
}
