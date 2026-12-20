import { StyleSheet, Text, View } from 'react-native';
import { barPercent } from '@dunari/core/lib/chart';
import type { YearRow } from '@dunari/core/lib/ledger';
import { shortMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  RADIUS,
  SPACING,
  useTheme,
} from '../../theme/theme';
import { ColorDot } from '../ColorDot';

const HEIGHT = 120;
const BAR_MAX_WIDTH = SPACING[3];
const BAR_GAP = SPACING[0] / 2;

export function YearBars({ rows }: { rows: YearRow[] }) {
  const { colors } = useTheme();
  const peak = Math.max(
    ...rows.flatMap((row) => [row.incomeCents, row.expenseCents]),
  );
  const series = [
    { label: SCREEN_TEXTS.incomes, color: colors.positive },
    { label: SCREEN_TEXTS.expenses, color: colors.accent },
  ];

  return (
    <View style={styles.chart}>
      <View style={styles.legend}>
        {series.map((item) => (
          <View key={item.label} style={styles.legendItem}>
            <ColorDot color={item.color} />
            <Text style={[styles.legendText, { color: colors.muted }]}>
              {item.label}
            </Text>
          </View>
        ))}
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={[
          SCREEN_TEXTS.monthByMonth,
          ...series.map((item) => item.label),
        ].join(', ')}
        style={styles.columns}
      >
        {rows.map((row) => (
          <View key={row.month} style={styles.column}>
            <View style={[styles.bars, { borderColor: colors.border }]}>
              {[row.incomeCents, row.expenseCents].map((cents, index) => (
                <View
                  key={series[index].label}
                  testID={`bar-${row.month}-${index}`}
                  style={[
                    styles.bar,
                    {
                      height: `${barPercent(cents, peak)}%`,
                      backgroundColor: series[index].color,
                    },
                  ]}
                />
              ))}
            </View>
            <Text style={[styles.month, { color: colors.muted }]}>
              {shortMonth(row.month).charAt(0)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: {
    gap: SPACING[4],
  },
  legend: {
    flexDirection: 'row',
    gap: SPACING[5],
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[1],
  },
  legendText: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.small,
  },
  columns: {
    flexDirection: 'row',
    gap: SPACING[0],
  },
  column: {
    flex: 1,
    alignItems: 'center',
    gap: SPACING[0],
  },
  bars: {
    height: HEIGHT,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: BAR_GAP,
    borderBottomWidth: BORDER_WIDTH,
  },
  bar: {
    flex: 1,
    maxWidth: BAR_MAX_WIDTH,
    borderTopLeftRadius: RADIUS.control,
    borderTopRightRadius: RADIUS.control,
  },
  month: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.caption,
  },
});
