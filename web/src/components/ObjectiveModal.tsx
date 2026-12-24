import { type FormEvent, useState } from 'react';
import { Checkbox, Modal, TextInput } from '@mantine/core';
import type { ObjectiveView } from '@dunari/contracts/ledger';
import { ENTRY_TEXTS, NAME_MAX_LENGTH } from '@dunari/core/lib/entryForms';
import {
  buildObjective,
  emptyObjectiveForm,
  OBJECTIVE_TEXTS,
  type ObjectiveFormValues,
  objectiveFormOf,
} from '@dunari/core/lib/objectives';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { EntryFooter } from './EntryFormParts';

interface FormProps {
  objective: ObjectiveView | null;
  onClose(): void;
}

function ObjectiveForm({ objective, onClose }: FormProps) {
  const { objectives, saveObjective, removeObjective } = useSpace();
  const [values, setValues] = useState<ObjectiveFormValues>(() =>
    objective ? objectiveFormOf(objective) : emptyObjectiveForm(objectives),
  );
  const set = (patch: Partial<ObjectiveFormValues>) =>
    setValues((current) => ({ ...current, ...patch }));
  const built = buildObjective(values);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!('fields' in built)) return;
    saveObjective(objective?.id ?? null, built.fields);
    onClose();
  }

  return (
    <form className="dunari-form" onSubmit={submit} noValidate>
      <TextInput
        label={OBJECTIVE_TEXTS.name}
        placeholder={OBJECTIVE_TEXTS.namePlaceholder}
        size="md"
        maxLength={NAME_MAX_LENGTH}
        data-autofocus
        value={values.name}
        onChange={(event) => set({ name: event.currentTarget.value })}
      />
      <TextInput
        label={OBJECTIVE_TEXTS.target}
        inputMode="decimal"
        placeholder={ENTRY_TEXTS.amountPlaceholder}
        leftSection={ENTRY_TEXTS.currency}
        size="md"
        value={values.target}
        onChange={(event) => set({ target: event.currentTarget.value })}
      />
      <Checkbox
        label={OBJECTIVE_TEXTS.featured}
        checked={values.featured}
        onChange={(event) => set({ featured: event.currentTarget.checked })}
      />
      <EntryFooter
        missing={'missing' in built ? built.missing : null}
        labels={OBJECTIVE_TEXTS}
        onRemove={
          objective
            ? () => {
                removeObjective(objective.id);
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

export function ObjectiveModal({ opened, turn, ...form }: Props) {
  return (
    <Modal
      opened={opened}
      onClose={form.onClose}
      title={
        form.objective
          ? OBJECTIVE_TEXTS.editObjective
          : OBJECTIVE_TEXTS.newObjective
      }
      centered
    >
      <ObjectiveForm key={turn} {...form} />
    </Modal>
  );
}
