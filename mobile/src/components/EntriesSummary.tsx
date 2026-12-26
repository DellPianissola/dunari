import { StyleSheet, Text, View } from 'react-native';
import { ENTRY_TEXTS } from '@dunari/core/lib/entryForms';
import { monthEntries, monthSummary } from '@dunari/core/lib/ledger';
import { formatCents } from '@dunari/core/lib/money';
import { monthName, type YearMonth } from '@dunari/core/lib/month';
import { entryCount } from '@dunari/core/lib/screens';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { FONT_SIZE, FONTS, SPACING, useTheme } from '../theme/theme';
import { Cents } from './Cents';
import { EntrySort } from './EntrySort';
import { RoundButton } from './RoundButton';

interface Props {
  month: YearMonth;
  onAdd: () => void;
}

export function EntriesSummary({ month, onAdd }: Props) {
  const { colors } = useTheme();
  const { expenses, incomes } = useFilteredSpace();
  const count = [
    monthName(month),
    entryCount(monthEntries(expenses, month).length),
  ].join(' · ');
  const { expenseCents } = monthSummary(expenses, incomes, month);

  return (
    <View style={styles.bar}>
      <View
        accessible
        accessibilityLabel={`${count}, ${formatCents(expenseCents)}`}
        style={styles.texts}
      >
        <Cents
          value={expenseCents}
          numberOfLines={1}
          style={[styles.total, { color: colors.text }]}
        />
        <Text numberOfLines={1} style={[styles.count, { color: colors.muted }]}>
          {count}
        </Text>
      </View>
      <EntrySort />
      <RoundButton
        label={ENTRY_TEXTS.newExpense}
        icon="plus"
        filled
        onPress={onAdd}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[2],
  },
  texts: {
    flex: 1,
  },
  total: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.input,
    fontVariant: ['tabular-nums'],
  },
  count: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.small,
  },
});
