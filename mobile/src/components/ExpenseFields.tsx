import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ExpenseView } from '@dunari/core/api/spaces';
import { BULK_TEXTS } from '@dunari/core/lib/bulkEntries';
import { offeredCategories } from '@dunari/core/lib/categories';
import {
  amountLabel,
  asksFirstInstallment,
  dayOptions,
  ENTRY_TEXTS,
  type ExpenseFormValues,
  KIND_OPTIONS,
  pickedDay,
  todayOption,
} from '@dunari/core/lib/entryForms';
import { isShared, spenderOptions } from '@dunari/core/lib/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import {
  closesStatement,
  NOT_SET,
  paidWithOptions,
  PAYMENT_TEXTS,
} from '@dunari/core/lib/paymentMethods';
import { CREATE, type CreateKind } from '@dunari/core/lib/quickCreate';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { SPACING, useTheme } from '../theme/theme';
import { categoryOptions } from './categoryIcons';
import { AmountField, NameField } from './EntrySheet';
import { FieldCell, FieldRow } from './FieldRow';
import { Flow } from './Flow';
import { useCreateOption } from './QuickCreate';
import { DAY_COLUMNS, Select } from './Select';
import { TextField, type TextFieldRef } from './TextField';

interface Props {
  values: ExpenseFormValues;
  month: YearMonth;
  set: (patch: Partial<ExpenseFormValues>) => void;
  expense: ExpenseView | null;
  autoFocus?: boolean;
  onCreate: (
    kind: CreateKind,
    patch: (id: string) => Partial<ExpenseFormValues>,
  ) => void;
}

export function ExpenseFields({
  values,
  month,
  set,
  expense,
  autoFocus,
  onCreate,
}: Props) {
  const { name: theme } = useTheme();
  const { space, categories, paymentMethods } = useSpace();
  const paidWith = paidWithOptions(paymentMethods, expense?.paidWithId ?? null);
  const amount = useRef<TextFieldRef>(null);
  const withCreate = useCreateOption();

  return (
    <View style={styles.fields}>
      <Flow>
        <FieldRow>
          <FieldCell wide>
            <NameField
              value={values.name}
              onChangeText={(name) => set({ name })}
              placeholder={ENTRY_TEXTS.expensePlaceholder}
              autoFocus={autoFocus}
              next={amount}
            />
          </FieldCell>
          <FieldCell>
            <AmountField
              ref={amount}
              label={amountLabel(values.kind)}
              value={values.amount}
              onChangeText={(text) => set({ amount: text })}
            />
          </FieldCell>
        </FieldRow>
        <FieldRow>
          <FieldCell wide>
            <Select
              label={ENTRY_TEXTS.category}
              options={withCreate(
                'category',
                categoryOptions(
                  offeredCategories(categories, values.categoryId),
                  theme,
                ),
              )}
              value={values.categoryId}
              onChange={(categoryId) =>
                categoryId === CREATE
                  ? onCreate('category', (id) => ({ categoryId: id }))
                  : set({ categoryId })
              }
            />
          </FieldCell>
          {isShared(space) ? (
            <FieldCell>
              <Select
                label={ENTRY_TEXTS.spentBy}
                options={spenderOptions(space.members)}
                value={values.spentBy}
                onChange={(spentBy) => set({ spentBy })}
              />
            </FieldCell>
          ) : null}
        </FieldRow>
        <FieldRow>
          <FieldCell wide>
            <Select
              label={ENTRY_TEXTS.kind}
              options={KIND_OPTIONS}
              value={values.kind}
              onChange={(kind) => set({ kind })}
            />
          </FieldCell>
          <FieldCell>
            <Select
              label={
                closesStatement(paymentMethods, values.paidWithId)
                  ? PAYMENT_TEXTS.purchaseDay
                  : BULK_TEXTS.day
              }
              columns={DAY_COLUMNS}
              none={{ value: '', label: ENTRY_TEXTS.noDay }}
              shortcut={todayOption(month, new Date()) ?? undefined}
              options={dayOptions(month, values.kind, values.day)}
              value={values.day.trim()}
              onChange={(day) => set({ day: pickedDay(day, new Date()) })}
            />
          </FieldCell>
        </FieldRow>
        <Select
          label={PAYMENT_TEXTS.paidWith}
          options={withCreate('paymentMethod', paidWith)}
          value={values.paidWithId ?? NOT_SET}
          onChange={(picked) =>
            picked === CREATE
              ? onCreate('paymentMethod', (id) => ({ paidWithId: id }))
              : set({ paidWithId: picked === NOT_SET ? null : picked })
          }
        />
        {values.kind === 'INSTALLMENT' ? (
          <FieldRow>
            <FieldCell>
              <TextField
                label={ENTRY_TEXTS.installments}
                value={values.installments}
                onChangeText={(installments) => set({ installments })}
                keyboardType="number-pad"
              />
            </FieldCell>
            {asksFirstInstallment(values.kind, expense) ? (
              <FieldCell>
                <TextField
                  label={ENTRY_TEXTS.firstInstallment}
                  value={values.firstInstallment}
                  onChangeText={(firstInstallment) => set({ firstInstallment })}
                  keyboardType="number-pad"
                />
              </FieldCell>
            ) : null}
          </FieldRow>
        ) : null}
      </Flow>
    </View>
  );
}

const styles = StyleSheet.create({
  fields: {
    gap: SPACING[4],
  },
});
