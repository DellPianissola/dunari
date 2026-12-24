import { type FormEvent, useState } from 'react';
import { Modal } from '@mantine/core';
import type { IncomeView } from '@dunari/contracts/ledger';
import {
  buildIncome,
  emptyIncomeForm,
  ENTRY_TEXTS,
  incomeFormOf,
  type IncomeFormValues,
} from '@dunari/core/lib/entryForms';
import type { YearMonth } from '@dunari/core/lib/month';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import {
  AmountInput,
  EntryFooter,
  NameInput,
  SpenderChoices,
} from './EntryFormParts';

interface FormProps {
  month: YearMonth;
  income: IncomeView | null;
  onClose(): void;
}

function IncomeForm({ month, income, onClose }: FormProps) {
  const { space, saveIncome, removeIncome } = useSpace();
  const [values, setValues] = useState<IncomeFormValues>(() =>
    income ? incomeFormOf(income) : emptyIncomeForm(),
  );
  const set = (patch: Partial<IncomeFormValues>) =>
    setValues((current) => ({ ...current, ...patch }));
  const built = buildIncome(values, income?.month ?? month);
  const missing = 'missing' in built ? built.missing : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!('fields' in built)) return;
    saveIncome(income?.id ?? null, built.fields);
    onClose();
  }

  return (
    <form className="dunari-form" onSubmit={submit} noValidate>
      <AmountInput
        label={ENTRY_TEXTS.amount}
        value={values.amount}
        onChange={(amount) => set({ amount })}
      />
      <NameInput
        placeholder={ENTRY_TEXTS.incomePlaceholder}
        value={values.name}
        onChange={(name) => set({ name })}
      />
      <SpenderChoices
        legend={ENTRY_TEXTS.receivedBy}
        space={space}
        value={values.memberId}
        onChange={(memberId) => set({ memberId })}
      />
      <EntryFooter
        missing={missing}
        onRemove={
          income
            ? () => {
                removeIncome(income.id);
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

export function IncomeModal({ opened, turn, ...form }: Props) {
  return (
    <Modal
      opened={opened}
      onClose={form.onClose}
      title={form.income ? ENTRY_TEXTS.editIncome : ENTRY_TEXTS.newIncome}
      centered
    >
      <IncomeForm key={turn} {...form} />
    </Modal>
  );
}
