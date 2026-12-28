import { type FormEvent, useState } from 'react';
import { Modal } from '@mantine/core';
import type { IncomeView } from '@dunari/contracts/ledger';
import {
  buildIncome,
  ENTRY_TEXTS,
  incomeFormOf,
  type IncomeFormValues,
} from '@dunari/core/lib/entryForms';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import {
  AmountInput,
  EntryFooter,
  NameInput,
  SpenderChoices,
} from './EntryFormParts';
import { Form } from './Form';

interface FormProps {
  income: IncomeView;
  onClose(): void;
}

function IncomeForm({ income, onClose }: FormProps) {
  const { space, saveIncome, removeIncome } = useSpace();
  const [values, setValues] = useState<IncomeFormValues>(() =>
    incomeFormOf(income),
  );
  const set = (patch: Partial<IncomeFormValues>) =>
    setValues((current) => ({ ...current, ...patch }));
  const built = buildIncome(values, income.month);
  const missing = 'missing' in built ? built.missing : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!('fields' in built)) return;
    saveIncome(income.id, built.fields);
    onClose();
  }

  return (
    <Form onSubmit={submit}>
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
        onRemove={() => {
          removeIncome(income.id);
          onClose();
        }}
      />
    </Form>
  );
}

interface Props {
  opened: boolean;
  turn: number;
  income: IncomeView | null;
  onClose(): void;
}

export function IncomeModal({ opened, turn, income, onClose }: Props) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={ENTRY_TEXTS.editIncome}
      centered
    >
      {income && <IncomeForm key={turn} income={income} onClose={onClose} />}
    </Modal>
  );
}
