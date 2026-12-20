import { StyleSheet, View } from 'react-native';
import type { MonthSummary } from '@dunari/core/lib/ledger';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { SPACING, useTheme } from '../theme/theme';
import { balanceColor, StatTile } from './StatTile';

interface Props {
  summary: MonthSummary;
  balanceLabel: string;
}

export function SummaryTiles({ summary, balanceLabel }: Props) {
  const { colors } = useTheme();

  return (
    <View style={styles.tiles}>
      <View style={styles.row}>
        <StatTile
          label={SCREEN_TEXTS.incomes}
          cents={summary.incomeCents}
          color={colors.positive}
          icon="arrow-bottom-left"
        />
        <StatTile
          label={SCREEN_TEXTS.expenses}
          cents={summary.expenseCents}
          color={colors.accent}
          icon="arrow-top-right"
        />
      </View>
      <View style={styles.row}>
        <StatTile
          label={balanceLabel}
          cents={summary.balanceCents}
          color={balanceColor(summary.balanceCents, colors)}
          icon="scale-balance"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tiles: {
    gap: SPACING[4],
  },
  row: {
    flexDirection: 'row',
    gap: SPACING[4],
  },
});
