import type { GoalFields } from '@dunari/contracts/ledger';
import {
  GOAL_TEXTS,
  type GoalFormValues,
  pastEditHint,
  repeatOptions,
  untilOptions,
} from '@dunari/core/lib/goals';
import type { YearMonth } from '@dunari/core/lib/month';
import { MutedLine } from './Card';
import { Choice } from './Choice';
import { AmountField } from './EntrySheet';
import { Explained } from './Explained';
import { FieldCell, FieldRow } from './FieldRow';
import { Select } from './Select';
import { TextField } from './TextField';

type Rule = Pick<GoalFormValues, 'fixed' | 'percent'>;

interface RuleProps extends Rule {
  label: string;
  hint: string;
  onChange: (patch: Partial<Rule>) => void;
}

export function RuleFields({
  label,
  hint,
  fixed,
  percent,
  onChange,
}: RuleProps) {
  return (
    <>
      <Explained label={label} text={hint} />
      <FieldRow>
        <FieldCell>
          <AmountField
            label={GOAL_TEXTS.fixed}
            value={fixed}
            onChangeText={(next) => onChange({ fixed: next })}
          />
        </FieldCell>
        <FieldCell>
          <TextField
            label={GOAL_TEXTS.percent}
            placeholder={GOAL_TEXTS.percentPlaceholder}
            keyboardType="decimal-pad"
            value={percent}
            onChangeText={(next) => onChange({ percent: next })}
          />
        </FieldCell>
      </FieldRow>
    </>
  );
}

type Repeat = Pick<GoalFormValues, 'repeat' | 'until'>;

interface RepeatProps extends Repeat {
  month: YearMonth;
  past: boolean;
  original: Pick<GoalFields, 'startMonth'> | null;
  onChange: (patch: Partial<Repeat>) => void;
}

export function RepeatFields({
  month,
  past,
  original,
  repeat,
  until,
  onChange,
}: RepeatProps) {
  if (past) return <MutedLine text={pastEditHint(month)} />;

  return (
    <>
      <Choice
        label={GOAL_TEXTS.repeat}
        options={repeatOptions(month, original)}
        value={repeat}
        onChange={(next) => onChange({ repeat: next })}
      />
      {repeat === 'UNTIL' ? (
        <Select
          label={GOAL_TEXTS.until}
          options={untilOptions(month, until)}
          value={until}
          onChange={(next) => onChange({ until: next })}
        />
      ) : null}
    </>
  );
}
