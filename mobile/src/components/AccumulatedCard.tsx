import { StyleSheet, Text, View } from 'react-native';
import { accumulatedUntil, yearRows } from '@dunari/core/lib/ledger';
import {
  monthNumber,
  shortMonth,
  type YearMonth,
  yearOf,
} from '@dunari/core/lib/month';
import { countedOpening, OPENING_TEXTS } from '@dunari/core/lib/objectives';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { FONT_SIZE, FONTS, SPACING, useTheme } from '../theme/theme';
import { Button } from './Button';
import { Card } from './Card';
import { Cents } from './Cents';
import { HideValues } from './HideValues';
import { LineChart } from './charts/LineChart';

const LABEL_EVERY = 2;

interface Props {
  month: YearMonth;
  onOpening: () => void;
}

export function AccumulatedCard({ month, onOpening }: Props) {
  const { colors } = useTheme();
  const filtered = useFilteredSpace();
  const { expenses, incomes } = filtered;
  const opening = countedOpening(filtered);
  const cents = accumulatedUntil(expenses, incomes, month, opening);
  const rows = yearRows(expenses, incomes, yearOf(month), opening);

  return (
    <Card>
      <View style={styles.heading}>
        <Text style={[styles.label, { color: colors.muted }]}>
          {SCREEN_TEXTS.accumulated}
        </Text>
        <HideValues />
      </View>
      <Cents
        value={cents}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          styles.value,
          { color: cents < 0 ? colors.negative : colors.text },
        ]}
      />
      <LineChart
        label={`${SCREEN_TEXTS.accumulated}, ${SCREEN_TEXTS.monthByMonth}`}
        values={rows.map((row) => row.accumulatedCents)}
        labels={rows.map((row, index) =>
          index % LABEL_EVERY === 0 ? shortMonth(row.month) : null,
        )}
        highlight={monthNumber(month) - 1}
      />
      <Button
        label={OPENING_TEXTS.open}
        onPress={onOpening}
        variant="quiet"
        icon="bank-outline"
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  label: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.body,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[3],
  },
  value: {
    marginTop: -SPACING[1],
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZE.hero,
    fontVariant: ['tabular-nums'],
  },
});
