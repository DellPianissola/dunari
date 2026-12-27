import { type CSSProperties, type ReactNode, useId, useState } from 'react';
import { Button, TextInput, VisuallyHidden } from '@mantine/core';
import type { SpaceView } from '@dunari/contracts/spaces';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { ENTRY_TEXTS, NAME_MAX_LENGTH } from '@dunari/core/lib/entryForms';
import { isShared, spenderOptions } from '@dunari/core/lib/ledger';
import { useWidthMotion } from '../motion/useWidthMotion';

export interface ChoiceOption {
  value: string;
  label: string;
  tone?: string;
  icon?: ReactNode;
}

interface ChoiceProps {
  type: 'radio' | 'checkbox';
  name: string;
  option: ChoiceOption;
  checked: boolean;
  compact?: boolean;
  onChange(): void;
}

export function Choice({
  type,
  name,
  option,
  checked,
  compact = false,
  onChange,
}: ChoiceProps) {
  return (
    <label
      className="dunari-choice"
      data-compact={compact ? '' : undefined}
      title={compact ? option.label : undefined}
      style={
        option.tone
          ? ({ '--choice-tone': option.tone } as CSSProperties)
          : undefined
      }
    >
      <input type={type} name={name} checked={checked} onChange={onChange} />
      {option.icon}
      {compact ? <VisuallyHidden>{option.label}</VisuallyHidden> : option.label}
    </label>
  );
}

interface ChoiceGroupProps {
  legend: string;
  options: ChoiceOption[];
  value: string | null;
  compact?: boolean;
  onChange(value: string): void;
}

export function ChoiceGroup({
  legend,
  options,
  value,
  compact,
  onChange,
}: ChoiceGroupProps) {
  const name = useId();
  const legendId = useId();
  return (
    <fieldset role="radiogroup" aria-labelledby={legendId}>
      <legend id={legendId}>{legend}</legend>
      <div className="dunari-choices" data-compact={compact ? '' : undefined}>
        {options.map((option) => (
          <Choice
            key={option.value}
            type="radio"
            compact={compact}
            name={name}
            option={option}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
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
  labels = ENTRY_TEXTS,
}: {
  missing: string | null;
  onRemove?: () => void;
  labels?: {
    save: string;
    remove: string;
    confirmRemove: string;
    removeHint?: string;
  };
}) {
  const [confirming, setConfirming] = useState(false);
  const label = missing ?? labels.save;
  const save = useWidthMotion<HTMLButtonElement>(label);

  if (confirming && onRemove) {
    return (
      <>
        {labels.removeHint && (
          <p className="dunari-confirm-text">{labels.removeHint}</p>
        )}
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
            {labels.confirmRemove}
          </Button>
        </div>
      </>
    );
  }
  return (
    <div className="dunari-modal-footer">
      {onRemove && (
        <Button
          key="remove"
          variant="subtle"
          color="red"
          className="dunari-modal-aside"
          onClick={() => setConfirming(true)}
        >
          {labels.remove}
        </Button>
      )}
      <Button key="save" ref={save} type="submit" disabled={missing !== null}>
        <span key={label} className="dunari-label-in">
          {label}
        </span>
      </Button>
    </div>
  );
}
