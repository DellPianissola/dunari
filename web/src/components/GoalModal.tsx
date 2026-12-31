import { type FormEvent, useState } from 'react';
import { Modal, TextInput } from '@mantine/core';
import type { GoalView } from '@dunari/contracts/ledger';
import { NAME_MAX_LENGTH } from '@dunari/core/lib/entryForms';
import {
  buildGoal,
  emptyGoalForm,
  GOAL_TEXTS,
  type GoalFormValues,
  goalFormOf,
  goalLabels,
  goalTargetCents,
  isPastEdit,
} from '@dunari/core/lib/goals';
import { monthLabel, monthOf, type YearMonth } from '@dunari/core/lib/month';
import { shareRoom } from '@dunari/core/lib/incomeShare';
import { useMoney } from '@dunari/core/sync/hiddenValues';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { EntryFooter } from './EntryFormParts';
import { RepeatFields, RuleFields } from './RuleFields';
import { Form } from './Form';

interface FormProps {
  month: YearMonth;
  incomeCents: number;
  goal: GoalView | null;
  onClose(): void;
}

function GoalForm({ month, incomeCents, goal, onClose }: FormProps) {
  const ledger = useSpace();
  const money = useMoney();
  const { saveGoal, endGoal } = ledger;
  const [values, setValues] = useState<GoalFormValues>(() =>
    goal ? goalFormOf(goal, month) : emptyGoalForm(month),
  );
  const set = (patch: Partial<GoalFormValues>) =>
    setValues((current) => ({ ...current, ...patch }));
  const past = isPastEdit(goal !== null, month, monthOf(new Date()));
  const built = buildGoal(
    values,
    month,
    goal,
    shareRoom(ledger, month, { goalId: goal?.id }, past),
  );
  const fields = 'fields' in built ? built.fields : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!fields) return;
    saveGoal(goal, fields, month);
    onClose();
  }

  return (
    <Form onSubmit={submit}>
      <TextInput
        label={GOAL_TEXTS.name}
        placeholder={GOAL_TEXTS.namePlaceholder}
        size="md"
        maxLength={NAME_MAX_LENGTH}
        data-autofocus
        value={values.name}
        onChange={(event) => set({ name: event.currentTarget.value })}
      />

      <RuleFields
        label={GOAL_TEXTS.rule}
        hint={GOAL_TEXTS.ruleHint}
        fixed={values.fixed}
        percent={values.percent}

        onChange={set}
      />

      <RepeatFields
        month={month}
        past={past}
        original={goal}
        repeat={values.repeat}
        until={values.until}
        onChange={set}
      />

      <div className="dunari-goal-preview" data-ready={fields ? '' : undefined}>
        <span>
          <strong>{monthLabel(month)}</strong>
        </span>
        <span className="dunari-figure" data-size="lg">
          {money(fields ? goalTargetCents(fields, incomeCents) : 0)}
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
    </Form>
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
