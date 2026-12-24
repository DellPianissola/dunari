import { StyleSheet, Text, View } from 'react-native';
import { barPercent } from '@dunari/core/lib/chart';
import {
  monthNumber,
  shortMonth,
  type YearMonth,
} from '@dunari/core/lib/month';
import { useChartTween } from '../../viewport';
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

export interface BarSeries {
  label: string;
  color: string;
}

interface Props {
  title: string;
  series: [BarSeries, BarSeries];
  rows: { month: YearMonth; cents: [number, number] }[];
}

const barKey = (month: YearMonth, index: number): string =>
  `${monthNumber(month)}-${index}`;

export function MonthBars({ title, series, rows }: Props) {
  const { colors } = useTheme();
  const peak = Math.max(...rows.flatMap((row) => row.cents));
  const {
    figures: heights,
    ref,
    look,
  } = useChartTween(
    Object.fromEntries(
      rows.flatMap((row) =>
        row.cents.map((cents, index) => [
          barKey(row.month, index),
          barPercent(cents, peak),
        ]),
      ),
    ),
  );

  return (
    <View ref={ref} onLayout={look} style={styles.chart}>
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
        accessibilityLabel={[title, ...series.map((item) => item.label)].join(
          ', ',
        )}
        style={styles.columns}
      >
        {rows.map((row) => (
          <View key={row.month} style={styles.column}>
            <View style={[styles.bars, { borderColor: colors.border }]}>
              {row.cents.map((_cents, index) => (
                <View
                  key={series[index].label}
                  testID={`bar-${row.month}-${index}`}
                  style={[
                    styles.bar,
                    {
                      height: `${heights[barKey(row.month, index)] ?? 0}%`,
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
