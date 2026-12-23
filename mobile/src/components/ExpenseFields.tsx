import { StyleSheet, View } from 'react-native';
import type { ExpenseView } from '@dunari/core/api/spaces';
import {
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
import { spenderOptions } from '@dunari/core/lib/ledger';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { SPACING } from '../theme/theme';
import { CATEGORY_ICON_NAMES } from './categoryIcons';
import { Choice } from './Choice';
import { AmountField, NameField } from './EntrySheet';
import { TextField } from './TextField';

interface Props {
  values: ExpenseFormValues;
  set: (patch: Partial<ExpenseFormValues>) => void;
  expense: ExpenseView | null;
}

export function ExpenseFields({ values, set, expense }: Props) {
  const { space, categories } = useSpace();

  return (
    <>
      <AmountField
        label={amountLabel(values.kind)}
        value={values.amount}
        onChangeText={(amount) => set({ amount })}
      />
      <NameField
        value={values.name}
        onChangeText={(name) => set({ name })}
        placeholder={ENTRY_TEXTS.expensePlaceholder}
      />
      <Choice
        label={ENTRY_TEXTS.category}
        options={offeredCategories(categories, values.categoryId).map(
          (category) => ({
            value: category.id,
            label: category.name,
            icon: CATEGORY_ICON_NAMES[categoryIconKey(category.icon)],
          }),
        )}
        value={values.categoryId}
        onChange={(categoryId) => set({ categoryId })}
      />
      <Choice
        label={ENTRY_TEXTS.spentBy}
        options={spenderOptions(space.members)}
        value={values.spentBy}
        onChange={(spentBy) => set({ spentBy })}
      />
      <Choice
        label={ENTRY_TEXTS.kind}
        options={KIND_OPTIONS}
        value={values.kind}
        onChange={(kind) => set({ kind })}
        layout="segments"
      />
      {values.kind === 'INSTALLMENT' ? (
        <View style={styles.pair}>
          <View style={styles.half}>
            <TextField
              label={ENTRY_TEXTS.installments}
              value={values.installments}
              onChangeText={(installments) => set({ installments })}
              keyboardType="number-pad"
            />
          </View>
          {asksFirstInstallment(values.kind, expense) ? (
            <View style={styles.half}>
              <TextField
                label={ENTRY_TEXTS.firstInstallment}
                value={values.firstInstallment}
                onChangeText={(firstInstallment) => set({ firstInstallment })}
                keyboardType="number-pad"
              />
            </View>
          ) : null}
        </View>
      ) : null}
      <TextField
        label={ENTRY_TEXTS.day}
        value={values.day}
        onChangeText={(day) => set({ day })}
        placeholder={ENTRY_TEXTS.optional}
        keyboardType="number-pad"
      />
    </>
  );
}

const styles = StyleSheet.create({
  pair: {
    flexDirection: 'row',
    gap: SPACING[4],
  },
  half: {
    flex: 1,
  },
});
