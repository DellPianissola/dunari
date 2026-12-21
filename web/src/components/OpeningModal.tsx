import { type FormEvent, useState } from 'react';
import { Modal, TextInput } from '@mantine/core';
import { ENTRY_TEXTS } from '@dunari/core/lib/entryForms';
import { monthLabel, type YearMonth } from '@dunari/core/lib/month';
import {
  buildOpening,
  OPENING_TEXTS,
  openingFormOf,
  openingOf,
} from '@dunari/core/lib/objectives';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { EntryFooter } from './EntryFormParts';

interface FormProps {
  month: YearMonth;
  onClose(): void;
}

function OpeningForm({ month, onClose }: FormProps) {
  const { openingBalances, saveOpening, removeOpening } = useSpace();
  const opening = openingOf(openingBalances);
  const [values, setValues] = useState(() => openingFormOf(opening));
  const from = opening?.month ?? month;
  const built = buildOpening(values, from);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!('fields' in built)) return;
    saveOpening(built.fields);
    onClose();
  }

  return (
    <form className="dunari-form" onSubmit={submit} noValidate>
      <TextInput
        label={OPENING_TEXTS.amount}
        description={`${OPENING_TEXTS.from} ${monthLabel(from)}`}
        inputMode="text"
        placeholder={ENTRY_TEXTS.amountPlaceholder}
        leftSection={ENTRY_TEXTS.currency}
        size="md"
        data-autofocus
        value={values.amount}
        onChange={(event) => setValues({ amount: event.currentTarget.value })}
      />
      <p className="dunari-caption dunari-form-hint">{OPENING_TEXTS.hint}</p>
      <EntryFooter
        missing={'missing' in built ? built.missing : null}
        labels={OPENING_TEXTS}
        onRemove={
          opening
            ? () => {
                removeOpening();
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

export function OpeningModal({ opened, turn, ...form }: Props) {
  return (
    <Modal
      opened={opened}
      onClose={form.onClose}
      title={OPENING_TEXTS.open}
      centered
    >
      <OpeningForm key={turn} {...form} />
    </Modal>
  );
}
