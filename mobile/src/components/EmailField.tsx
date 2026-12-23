import type { Ref, RefObject } from 'react';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { TextField, type TextFieldInput, type TextFieldRef } from './TextField';

interface Props extends Pick<
  TextFieldInput,
  'returnKeyType' | 'onSubmitEditing'
> {
  ref?: Ref<TextFieldRef>;
  value: string;
  onChangeText: (text: string) => void;
  next?: RefObject<TextFieldRef | null>;
}

export function EmailField(input: Props) {
  return (
    <TextField
      label={ACCOUNT_TEXTS.email}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="email"
      keyboardType="email-address"
      textContentType="emailAddress"
      {...input}
    />
  );
}
