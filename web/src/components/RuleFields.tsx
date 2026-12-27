import { useId } from 'react';
import { Select, TextInput } from '@mantine/core';
import type { GoalFields } from '@dunari/contracts/ledger';
import { ENTRY_TEXTS } from '@dunari/core/lib/entryForms';
import {
  GOAL_TEXTS,
  type GoalFormValues,
  pastEditHint,
  repeatOptions,
  untilOptions,
} from '@dunari/core/lib/goals';
import type { YearMonth } from '@dunari/core/lib/month';
import { useResizeMotion } from '../motion/useResizeMotion';
import { Info } from './Info';
import { Segmented } from './Segmented';

type Rule = Pick<GoalFormValues, 'fixed' | 'percent'>;

interface RuleProps extends Rule {
  label: string;
  hint: string;
  autoFocus?: boolean;
  onChange(patch: Partial<Rule>): void;
}

export function RuleFields({
  label,
  hint,
  fixed,
  percent,
  autoFocus = false,
  onChange,
}: RuleProps) {
  const labelId = useId();

  return (
    <div role="group" aria-labelledby={labelId}>
      <div className="dunari-explained">
        <span id={labelId} className="dunari-form-label">
          {label}
        </span>
        <Info about={label} text={hint} />
      </div>
      <div className="dunari-form-row">
        <TextInput
          aria-label={GOAL_TEXTS.fixed}
          description={GOAL_TEXTS.fixed}
          inputMode="decimal"
          placeholder={ENTRY_TEXTS.amountPlaceholder}
          leftSection={ENTRY_TEXTS.currency}
          size="md"
          data-autofocus={autoFocus || undefined}
          value={fixed}
          onChange={(event) => onChange({ fixed: event.currentTarget.value })}
        />
        <TextInput
          aria-label={GOAL_TEXTS.percent}
          description={GOAL_TEXTS.percent}
          inputMode="decimal"
          placeholder={GOAL_TEXTS.percentPlaceholder}
          rightSection={GOAL_TEXTS.percentSuffix}
          size="md"
          value={percent}
          onChange={(event) => onChange({ percent: event.currentTarget.value })}
        />
      </div>
    </div>
  );
}

type Repeat = Pick<GoalFormValues, 'repeat' | 'until'>;

interface RepeatProps extends Repeat {
  month: YearMonth;
  past: boolean;
  original: Pick<GoalFields, 'startMonth'> | null;
  onChange(patch: Partial<Repeat>): void;
}

export function RepeatFields({
  month,
  past,
  original,
  repeat,
  until,
  onChange,
}: RepeatProps) {
  const lasts = repeat === 'UNTIL';
  const { anchor, row, shown, remember } = useResizeMotion<
    HTMLFieldSetElement,
    HTMLDivElement
  >(lasts && !past);

  if (past) return <p className="dunari-caption">{pastEditHint(month)}</p>;

  return (
    <>
      <fieldset ref={anchor}>
        <legend>{GOAL_TEXTS.repeat}</legend>
        <Segmented
          label={GOAL_TEXTS.repeat}
          options={repeatOptions(month, original)}
          value={repeat}
          onChange={(next) => {
            remember();
            onChange({ repeat: next });
          }}
        />
      </fieldset>
      {shown && (
        <div ref={row}>
          <Select
            label={GOAL_TEXTS.until}
            size="md"
            allowDeselect={false}
            data={untilOptions(month, until)}
            value={until}
            onChange={(next) => onChange({ until: next ?? until })}
          />
        </div>
      )}
    </>
  );
}
