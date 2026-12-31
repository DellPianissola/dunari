import { Fragment, type ReactNode, useState } from 'react';
import { Platform } from 'react-native';
import {
  type Built,
  ENTRY_TEXTS,
  NAME_MAX_LENGTH,
} from '@dunari/core/lib/entryForms';
import { typedAmount } from '@dunari/core/lib/money';
import { Button } from './Button';
import { RemoveButton, type RemoveLabels } from './RemoveButton';
import { Sheet, SheetBody, SheetFooter } from './Sheet';
import { TextField, type TextFieldProps } from './TextField';

const NEW_TARGET = 'new';

function useOpening(visible: boolean): number {
  const [opening, setOpening] = useState(0);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setOpening(opening + 1);
  }
  return opening;
}

interface SheetProps {
  visible: boolean;
  title: string;
  step?: string;
  targetId: string | null;
  onBack?: () => void;
  onClose: () => void;
  children: ReactNode;
}

export function EntrySheet({
  visible,
  title,
  step,
  targetId,
  onBack,
  onClose,
  children,
}: SheetProps) {
  const opening = useOpening(visible);

  return (
    <Sheet
      visible={visible}
      title={title}
      step={step}
      onBack={onBack}
      onClose={onClose}
    >
      {/* Sheet keeps its content until it has left: no key, stale form. */}
      <Fragment key={`${opening}:${targetId ?? NEW_TARGET}`}>
        {children}
      </Fragment>
    </Sheet>
  );
}

export function useFormValues<V>(initial: () => V) {
  const [values, setValues] = useState(initial);
  const set = (patch: Partial<V>) =>
    setValues((current) => ({ ...current, ...patch }));
  return { values, set };
}

const removeLabels = (
  labels: Partial<RemoveLabels>,
): RemoveLabels | undefined =>
  labels.remove && labels.confirmRemove
    ? { ...labels, remove: labels.remove, confirmRemove: labels.confirmRemove }
    : undefined;

interface FormProps<F> {
  built: Built<F>;
  onSave: (fields: F) => void;
  onRemove?: () => void;
  onClose: () => void;
  labels?: { save: string } & Partial<RemoveLabels>;
  children: ReactNode;
}

export function EntryForm<F>({
  built,
  onSave,
  onRemove,
  onClose,
  labels = ENTRY_TEXTS,
  children,
}: FormProps<F>) {
  const ready = 'fields' in built;

  return (
    <>
      <SheetBody>{children}</SheetBody>
      <SheetFooter>
        <Button
          label={ready ? labels.save : built.missing}
          onPress={() => {
            if (!('fields' in built)) return;
            onSave(built.fields);
            onClose();
          }}
          disabled={!ready}
        />
        {onRemove ? (
          <RemoveButton
            labels={removeLabels(labels)}
            onRemove={() => {
              onRemove();
              onClose();
            }}
          />
        ) : null}
      </SheetFooter>
    </>
  );
}

type FieldProps = Omit<TextFieldProps, 'label'>;

const SIGNED_KEYBOARD =
  Platform.OS === 'android' ? 'numeric' : 'numbers-and-punctuation';

export function AmountField({
  label,
  signed = false,
  onChangeText,
  ...input
}: TextFieldProps & { signed?: boolean }) {
  return (
    <TextField
      label={label}
      prefix={ENTRY_TEXTS.currency}
      placeholder={ENTRY_TEXTS.amountPlaceholder}
      {...input}
      keyboardType={signed ? SIGNED_KEYBOARD : 'number-pad'}
      onChangeText={(text) =>
        onChangeText?.(typedAmount(text, input.value ?? '', signed))
      }
    />
  );
}

export function NameField({ placeholder, ...input }: FieldProps) {
  return (
    <TextField
      label={ENTRY_TEXTS.name}
      placeholder={placeholder}
      maxLength={NAME_MAX_LENGTH}
      {...input}
    />
  );
}
