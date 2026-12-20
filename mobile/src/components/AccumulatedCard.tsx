import { StyleSheet, Text } from 'react-native';
import { accumulatedUntil, yearRows } from '@dunari/core/lib/ledger';
import { formatCents } from '@dunari/core/lib/money';
import {
  monthNumber,
  shortMonth,
  type YearMonth,
  yearOf,
} from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { FONT_SIZE, FONTS, SPACING, useTheme } from '../theme/theme';
import { Card } from './Card';
import { LineChart } from './charts/LineChart';

const LABEL_EVERY = 2;

export function AccumulatedCard({ month }: { month: YearMonth }) {
  const { colors } = useTheme();
  const { expenses, incomes } = useFilteredSpace();
  const cents = accumulatedUntil(expenses, incomes, month);
  const rows = yearRows(expenses, incomes, yearOf(month));

  return (
    <Card>
      <Text style={[styles.label, { color: colors.muted }]}>
        {SCREEN_TEXTS.accumulated}
      </Text>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          styles.value,
          { color: cents < 0 ? colors.negative : colors.text },
        ]}
      >
        {formatCents(cents)}
      </Text>
      <LineChart
        label={`${SCREEN_TEXTS.accumulated}, ${SCREEN_TEXTS.monthByMonth}`}
        values={rows.map((row) => row.accumulatedCents)}
        labels={rows.map((row, index) =>
          index % LABEL_EVERY === 0 ? shortMonth(row.month) : null,
        )}
        highlight={monthNumber(month) - 1}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  label: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.body,
  },
  value: {
    marginTop: -SPACING[1],
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZE.hero,
    fontVariant: ['tabular-nums'],
  },
});
