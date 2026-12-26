import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ExpenseView } from '@dunari/core/api/spaces';
import { BULK_TEXTS } from '@dunari/core/lib/bulkEntries';
import {
  categoryColorKey,
  categoryIconKey,
  offeredCategories,
} from '@dunari/core/lib/categories';
import {
  amountLabel,
  asksFirstInstallment,
  ENTRY_TEXTS,
  type ExpenseFormValues,
  KIND_OPTIONS,
} from '@dunari/core/lib/entryForms';
import { isShared, spenderOptions } from '@dunari/core/lib/ledger';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { categoryHex, SPACING, useTheme } from '../theme/theme';
import { CATEGORY_ICON_NAMES } from './categoryIcons';
import { AmountField, NameField } from './EntrySheet';
import { FieldCell, FieldRow } from './FieldRow';
import { Flow } from './Flow';
import { Select } from './Select';
import { TextField, type TextFieldRef } from './TextField';

interface Props {
  values: ExpenseFormValues;
  set: (patch: Partial<ExpenseFormValues>) => void;
  expense: ExpenseView | null;
  autoFocus?: boolean;
}

export function ExpenseFields({ values, set, expense, autoFocus }: Props) {
  const { name: theme } = useTheme();
  const { space, categories } = useSpace();
  const amount = useRef<TextFieldRef>(null);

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
              options={offeredCategories(categories, values.categoryId).map(
                (category) => ({
                  value: category.id,
                  label: category.name,
                  icon: CATEGORY_ICON_NAMES[categoryIconKey(category.icon)],
                  tone: categoryHex(categoryColorKey(category.color), theme),
                }),
              )}
              value={values.categoryId}
              onChange={(categoryId) => set({ categoryId })}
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
            <TextField
              label={BULK_TEXTS.day}
              accessibilityLabel={ENTRY_TEXTS.day}
              value={values.day}
              onChangeText={(day) => set({ day })}
              placeholder={ENTRY_TEXTS.optional}
              keyboardType="number-pad"
            />
          </FieldCell>
        </FieldRow>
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
