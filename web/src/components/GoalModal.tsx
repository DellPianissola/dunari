import { type FormEvent, useId, useState } from 'react';
import { Modal, Select, TextInput } from '@mantine/core';
import type { GoalView } from '@dunari/contracts/ledger';
import { ENTRY_TEXTS, NAME_MAX_LENGTH } from '@dunari/core/lib/entryForms';
import {
  buildGoal,
  emptyGoalForm,
  GOAL_TEXTS,
  type GoalFormValues,
  goalFormOf,
  goalLabels,
  goalTargetCents,
  isPastEdit,
  pastEditHint,
  repeatOptions,
  untilOptions,
} from '@dunari/core/lib/goals';
import { formatCents } from '@dunari/core/lib/money';
import { monthLabel, monthOf, type YearMonth } from '@dunari/core/lib/month';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { EntryFooter } from './EntryFormParts';
import { Info } from './Info';
import { Segmented } from './Segmented';

interface FormProps {
  month: YearMonth;
  incomeCents: number;
  goal: GoalView | null;
  onClose(): void;
}

function GoalForm({ month, incomeCents, goal, onClose }: FormProps) {
  const { saveGoal, endGoal } = useSpace();
  const [values, setValues] = useState<GoalFormValues>(() =>
    goal ? goalFormOf(goal, month) : emptyGoalForm(month),
  );
  const set = (patch: Partial<GoalFormValues>) =>
    setValues((current) => ({ ...current, ...patch }));
  const ruleId = useId();
  const past = isPastEdit(goal, month, monthOf(new Date()));
  const built = buildGoal(values, month, goal);
  const fields = 'fields' in built ? built.fields : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!fields) return;
    saveGoal(goal, fields, month);
    onClose();
  }

  return (
    <form className="dunari-form" onSubmit={submit} noValidate>
      <TextInput
        label={GOAL_TEXTS.name}
        placeholder={GOAL_TEXTS.namePlaceholder}
        size="md"
        maxLength={NAME_MAX_LENGTH}
        data-autofocus
        value={values.name}
        onChange={(event) => set({ name: event.currentTarget.value })}
      />

      <div role="group" aria-labelledby={ruleId}>
        <div className="dunari-explained">
          <span id={ruleId} className="dunari-form-label">
            {GOAL_TEXTS.rule}
          </span>
          <Info about={GOAL_TEXTS.rule} text={GOAL_TEXTS.ruleHint} />
        </div>
        <div className="dunari-form-row">
          <TextInput
            aria-label={GOAL_TEXTS.fixed}
            description={GOAL_TEXTS.fixed}
            inputMode="decimal"
            placeholder={ENTRY_TEXTS.amountPlaceholder}
            leftSection={ENTRY_TEXTS.currency}
            size="md"
            value={values.fixed}
            onChange={(event) => set({ fixed: event.currentTarget.value })}
          />
          <TextInput
            aria-label={GOAL_TEXTS.percent}
            description={GOAL_TEXTS.percent}
            inputMode="decimal"
            placeholder={GOAL_TEXTS.percentPlaceholder}
            rightSection={GOAL_TEXTS.percentSuffix}
            size="md"
            value={values.percent}
            onChange={(event) => set({ percent: event.currentTarget.value })}
          />
        </div>
      </div>

      {past ? (
        <p className="dunari-caption">{pastEditHint(month)}</p>
      ) : (
        <fieldset>
          <legend>{GOAL_TEXTS.repeat}</legend>
          <Segmented
            label={GOAL_TEXTS.repeat}
            options={repeatOptions(month, goal)}
            value={values.repeat}
            onChange={(repeat) => set({ repeat })}
          />
        </fieldset>
      )}
      {!past && values.repeat === 'UNTIL' && (
        <Select
          label={GOAL_TEXTS.until}
          size="md"
          allowDeselect={false}
          data={untilOptions(month, values.until)}
          value={values.until}
          onChange={(until) => set({ until: until ?? values.until })}
        />
      )}

      <div className="dunari-goal-preview" data-ready={fields ? '' : undefined}>
        <span>
          <strong>{monthLabel(month)}</strong>
        </span>
        <span className="dunari-figure" data-size="lg">
          {formatCents(fields ? goalTargetCents(fields, incomeCents) : 0)}
        </span>
      </div>

      <EntryFooter
        missing={'missing' in built ? built.missing : null}
        labels={goalLabels(past, month)}
        onRemove={
          goal
            ? () => {
                endGoal(goal, month);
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

export function GoalModal({ opened, turn, ...form }: Props) {
  return (
    <Modal
      opened={opened}
      onClose={form.onClose}
      title={form.goal ? GOAL_TEXTS.editGoal : GOAL_TEXTS.newGoal}
      size="lg"
      centered
    >
      <GoalForm key={turn} {...form} />
    </Modal>
  );
}
