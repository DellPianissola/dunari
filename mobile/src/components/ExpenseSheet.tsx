import { StyleSheet, View } from 'react-native';
import type { ExpenseView } from '@dunari/core/api/spaces';
import {
  categoryIconKey,
  offeredCategories,
} from '@dunari/core/lib/categories';
import {
  amountLabel,
  asksFirstInstallment,
  buildExpense,
  emptyExpenseForm,
  ENTRY_TEXTS,
  expenseFormOf,
  KIND_OPTIONS,
} from '@dunari/core/lib/entryForms';
import { spenderOptions } from '@dunari/core/lib/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { SPACING } from '../theme/theme';
import { CATEGORY_ICON_NAMES } from './categoryIcons';
import { Choice } from './Choice';
import {
  AmountField,
  EntryForm,
  EntrySheet,
  NameField,
  useFormValues,
} from './EntrySheet';
import { TextField } from './TextField';

interface Props {
  visible: boolean;
  expense: ExpenseView | null;
  month: YearMonth;
  onClose: () => void;
}

export function ExpenseSheet({ visible, expense, month, onClose }: Props) {
  return (
    <EntrySheet
      visible={visible}
      title={expense ? ENTRY_TEXTS.editExpense : ENTRY_TEXTS.newExpense}
      targetId={expense?.id ?? null}
      onClose={onClose}
    >
      <ExpenseForm expense={expense} month={month} onClose={onClose} />
    </EntrySheet>
  );
}

function ExpenseForm({ expense, month, onClose }: Omit<Props, 'visible'>) {
  const { space, categories, saveExpense, removeExpense } = useSpace();
  const { values, set } = useFormValues(() =>
    expense ? expenseFormOf(expense) : emptyExpenseForm(),
  );

  return (
    <EntryForm
      built={buildExpense(values, month, expense)}
      onSave={(fields) => saveExpense(expense, fields, month)}
      onRemove={expense ? () => removeExpense(expense.id) : undefined}
      onClose={onClose}
    >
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
    </EntryForm>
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
