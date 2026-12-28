import { StyleSheet, View } from 'react-native';
import type { PaymentMethodView } from '@dunari/contracts/ledger';
import { categoryColorKey } from '@dunari/core/lib/categories';
import { isShared, spenderOptions } from '@dunari/core/lib/ledger';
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
  NOT_SET,
  PAYMENT_TEXTS,
} from '@dunari/core/lib/paymentMethods';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { categoryHex, SPACING, TOUCH_MIN, useTheme } from '../theme/theme';
import { ColorDot } from './ColorDot';
import { ColorField } from './ColorField';
import { EntryForm, useFormValues } from './EntrySheet';
import { Explained } from './Explained';
import { ManageList } from './ManageList';
import { DAY_COLUMNS, Select } from './Select';
import { TextField } from './TextField';

function MethodDot({ method }: { method: PaymentMethodView }) {
  const { name } = useTheme();
  return (
    <View style={styles.badge}>
      <ColorDot color={categoryHex(categoryColorKey(method.color), name)} />
    </View>
  );
}

interface FormProps {
  target: PaymentMethodView | null;
  onSaved?: (id: string) => void;
  onDone: () => void;
}

export function MethodForm({ target: method, onSaved, onDone }: FormProps) {
  const { paymentMethods, space, savePaymentMethod } = useSpace();
  const { values, set } = useFormValues(() =>
    method
      ? methodFormOf(method, space.members)
      : emptyMethodForm(paymentMethods),
  );

  return (
    <EntryForm
      built={buildMethod(values, paymentMethods, method)}
      labels={PAYMENT_TEXTS}
      onSave={(fields) => {
        const id = savePaymentMethod(method, fields);
        onSaved?.(id);
      }}
      onRemove={
        method
          ? () => savePaymentMethod(method, methodWrite(method, true))
          : undefined
      }
      onClose={onDone}
    >
      <TextField
        label={PAYMENT_TEXTS.name}
        placeholder={PAYMENT_TEXTS.namePlaceholder}
        maxLength={PAYMENT_METHOD_LIMITS.nameMaxLength}
        value={values.name}
        onChangeText={(name) => set({ name })}
      />
      <ColorField value={values.color} onChange={(color) => set({ color })} />
      {isShared(space) ? (
        <Select
          label={PAYMENT_TEXTS.owner}
          options={spenderOptions(space.members)}
          value={values.owner}
          onChange={(owner) => set({ owner })}
        />
      ) : null}
      <View style={styles.field}>
        <Explained
          label={PAYMENT_TEXTS.closingDay}
          text={PAYMENT_TEXTS.closingHint}
        />
        <Select
          bare
          label={PAYMENT_TEXTS.closingDay}
          columns={DAY_COLUMNS}
          none={{ value: NOT_SET, label: PAYMENT_TEXTS.noClosingDay }}
          options={closingDayOptions()}
          value={values.closingDay}
          onChange={(closingDay) => set({ closingDay })}
        />
      </View>
    </EntryForm>
  );
}

function MethodList({
  onEdit,
}: {
  onEdit: (method: PaymentMethodView | null) => void;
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

export type PaymentMethodsView = 'list' | { method: PaymentMethodView | null };

export function paymentMethodsTitle(view: PaymentMethodsView): string {
  if (view === 'list') return PAYMENT_TEXTS.open;
  return view.method ? PAYMENT_TEXTS.editMethod : PAYMENT_TEXTS.newMethod;
}

export function paymentMethodsBack(
  view: PaymentMethodsView,
): PaymentMethodsView | null {
  return view === 'list' ? null : 'list';
}

interface Props {
  view: PaymentMethodsView;
  onView: (view: PaymentMethodsView) => void;
}

export function PaymentMethods({ view, onView }: Props) {
  return view === 'list' ? (
    <MethodList onEdit={(method) => onView({ method })} />
  ) : (
    <MethodForm target={view.method} onDone={() => onView('list')} />
  );
}

const styles = StyleSheet.create({
  badge: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: {
    gap: SPACING[1],
  },
});
