import { TextInput, type TextInputProps } from '@mantine/core';
import { ENTRY_TEXTS } from '@dunari/core/lib/entryForms';
import { typedAmount } from '@dunari/core/lib/money';

interface Props extends Omit<
  TextInputProps,
  'value' | 'onChange' | 'inputMode' | 'placeholder'
> {
  value: string;
  onChange(value: string): void;
  signed?: boolean;
}

export function MoneyInput({
  value,
  onChange,
  signed = false,
  ...input
}: Props) {
  return (
    <TextInput
      inputMode={signed ? 'text' : 'numeric'}
      placeholder={ENTRY_TEXTS.amountPlaceholder}
      {...input}
      value={value}
      onChange={(event) =>
        onChange(typedAmount(event.currentTarget.value, value, signed))
      }
    />
  );
}
