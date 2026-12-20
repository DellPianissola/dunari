import { type CSSProperties, type ReactNode, useId, useState } from 'react';
import { Button, TextInput } from '@mantine/core';
import type { SpaceView } from '@dunari/contracts/spaces';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { ENTRY_TEXTS, NAME_MAX_LENGTH } from '@dunari/core/lib/entryForms';
import { isShared, spenderOptions } from '@dunari/core/lib/ledger';

export interface ChoiceOption {
  value: string;
  label: string;
  tone?: string;
  icon?: ReactNode;
}

interface ChoiceGroupProps {
  legend: string;
  options: ChoiceOption[];
  value: string | null;
  onChange(value: string): void;
}

export function ChoiceGroup({
  legend,
  options,
  value,
  onChange,
}: ChoiceGroupProps) {
  const name = useId();
  const legendId = useId();
  return (
    <fieldset role="radiogroup" aria-labelledby={legendId}>
      <legend id={legendId}>{legend}</legend>
      <div className="dunari-choices">
        {options.map((option) => (
          <label
            key={option.value}
            className="dunari-choice"
            style={
              option.tone
                ? ({ '--choice-tone': option.tone } as CSSProperties)
                : undefined
            }
          >
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.icon}
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface SpenderChoicesProps {
  legend: string;
  space: Pick<SpaceView, 'members'>;
  value: string;
  onChange(value: string): void;
}

export function SpenderChoices({
  legend,
  space,
  value,
  onChange,
}: SpenderChoicesProps) {
  if (!isShared(space)) return null;
  return (
    <ChoiceGroup
      legend={legend}
      options={spenderOptions(space.members)}
      value={value}
      onChange={onChange}
    />
  );
}

interface TextProps {
  value: string;
  onChange(value: string): void;
}

export function AmountInput({
  label,
  value,
  onChange,
}: TextProps & { label: string }) {
  return (
    <TextInput
      label={label}
      inputMode="decimal"
      placeholder={ENTRY_TEXTS.amountPlaceholder}
      leftSection={ENTRY_TEXTS.currency}
      size="md"
      data-autofocus
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
    />
  );
}

export function NameInput({
  placeholder,
  value,
  onChange,
}: TextProps & { placeholder: string }) {
  return (
    <TextInput
      label={ENTRY_TEXTS.name}
      placeholder={placeholder}
      size="md"
      maxLength={NAME_MAX_LENGTH}
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
    />
  );
}

export function EntryFooter({
  missing,
  onRemove,
}: {
  missing: string | null;
  onRemove?: () => void;
}) {
  const [confirming, setConfirming] = useState(false);

  if (confirming && onRemove) {
    return (
      <div className="dunari-modal-footer">
        <Button
          key="cancel"
          variant="default"
          autoFocus
          onClick={() => setConfirming(false)}
        >
          {ACCOUNT_TEXTS.cancel}
        </Button>
        <Button key="confirm" color="red" onClick={onRemove}>
          {ENTRY_TEXTS.confirmRemove}
        </Button>
      </div>
    );
  }
  return (
    <div className="dunari-modal-footer">
      {onRemove && (
        <Button
          key="remove"
          variant="subtle"
          color="red"
          className="dunari-modal-remove"
          onClick={() => setConfirming(true)}
        >
          {ENTRY_TEXTS.remove}
        </Button>
      )}
      <Button key="save" type="submit" disabled={missing !== null}>
        {missing ?? ENTRY_TEXTS.save}
      </Button>
    </div>
  );
}
