import { type FormEvent, useState } from 'react';
import { Select, TextInput } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import type { PaymentMethodView } from '@dunari/contracts/ledger';
import { ENTRY_TEXTS } from '@dunari/core/lib/entryForms';
import { PAYMENT_METHOD_LIMITS } from '@dunari/core/lib/limits';
import {
  activeMethods,
  archivedMethods,
  buildMethod,
  closingDayOptions,
  emptyMethodForm,
  methodCaption,
  methodFormOf,
  methodRestoreRefusal,
  methodWrite,
  PAYMENT_TEXTS,
  type PaymentMethodFormValues,
} from '@dunari/core/lib/paymentMethods';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { ICON_SIZE } from '../theme';
import { colorOf } from './CategoryIcon';
import { ColorField } from './ColorField';
import { EntryFooter, SpenderChoices } from './EntryFormParts';
import { Info } from './Info';
import { ManageList, ManageModal } from './ManageModal';
import { Form } from './Form';

export function MethodDot({ method }: { method: PaymentMethodView }) {
  return (
    <i
      aria-hidden
      className="dunari-swatch"
      style={{ background: colorOf(method) }}
    />
  );
}

export function methodChoices(methods: PaymentMethodView[]) {
  return methods.map((method) => ({
    value: method.id,
    label: method.name,
    tone: colorOf(method),
    icon: <i aria-hidden className="dunari-swatch" />,
  }));
}

interface FormProps {
  method: PaymentMethodView | null;
  name?: string;
  onBack?(): void;
  onDone(id?: string): void;
}

export function MethodForm({ method, name = '', onBack, onDone }: FormProps) {
  const { paymentMethods, space, savePaymentMethod } = useSpace();
  const [values, setValues] = useState<PaymentMethodFormValues>(() =>
    method
      ? methodFormOf(method, space.members)
      : { ...emptyMethodForm(paymentMethods), name },
  );
  const set = (patch: Partial<PaymentMethodFormValues>) =>
    setValues((current) => ({ ...current, ...patch }));
  const built = buildMethod(values, paymentMethods, method);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!('fields' in built)) return;
    onDone(savePaymentMethod(method, built.fields));
  }

  return (
    <Form onSubmit={submit}>
      {onBack && (
        <button type="button" className="dunari-link" onClick={onBack}>
          <IconArrowLeft aria-hidden size={ICON_SIZE.sm} />
          {PAYMENT_TEXTS.back}
        </button>
      )}
      <TextInput
        label={PAYMENT_TEXTS.name}
        placeholder={PAYMENT_TEXTS.namePlaceholder}
        size="md"
        maxLength={PAYMENT_METHOD_LIMITS.nameMaxLength}
        data-autofocus
        value={values.name}
        onChange={(event) => set({ name: event.currentTarget.value })}
      />
      <ColorField value={values.color} onChange={(color) => set({ color })} />
      <SpenderChoices
        legend={PAYMENT_TEXTS.owner}
        space={space}
        value={values.owner}
        onChange={(owner) => set({ owner })}
      />
      <Select
        label={
          <span className="dunari-explained">
            {PAYMENT_TEXTS.closingDay}
            <Info
              about={PAYMENT_TEXTS.closingDay}
              text={PAYMENT_TEXTS.closingHint}
            />
          </span>
        }
        placeholder={ENTRY_TEXTS.optional}
        size="md"
        clearable
        allowDeselect
        searchable
        withCheckIcon={false}
        classNames={{ dropdown: 'dunari-day-grid' }}
        data={closingDayOptions()}
        value={values.closingDay || null}
        onChange={(closingDay) => set({ closingDay: closingDay ?? '' })}
      />
      <EntryFooter
        missing={'missing' in built ? built.missing : null}
        labels={PAYMENT_TEXTS}
        onRemove={
          method
            ? () => {
                savePaymentMethod(method, methodWrite(method, true));
                onDone();
              }
            : undefined
        }
      />
    </Form>
  );
}

function MethodList({
  onEdit,
}: {
  onEdit(method: PaymentMethodView | null): void;
}) {
  const { paymentMethods, space, savePaymentMethod } = useSpace();

  return (
    <ManageList
      texts={PAYMENT_TEXTS}
      active={activeMethods(paymentMethods)}
      archived={archivedMethods(paymentMethods)}
      badge={(method) => <MethodDot method={method} />}
      caption={(method) => methodCaption(method, space.members)}
      refusal={(method) => methodRestoreRefusal(paymentMethods, method)}
      onEdit={onEdit}
      onRestore={(method) =>
        savePaymentMethod(method, methodWrite(method, false))
      }
    />
  );
}

const TITLES = {
  open: PAYMENT_TEXTS.open,
  create: PAYMENT_TEXTS.newMethod,
  edit: PAYMENT_TEXTS.editMethod,
};

export function PaymentMethodsModal({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose(): void;
}) {
  return (
    <ManageModal<PaymentMethodView>
      opened={opened}
      onClose={onClose}
      titles={TITLES}
      list={(onEdit) => <MethodList onEdit={onEdit} />}
      form={(method, onDone) => (
        <MethodForm method={method} onBack={onDone} onDone={onDone} />
      )}
    />
  );
}
