import { Animated, StyleSheet, Text, View } from 'react-native';
import { barPercent } from '@dunari/core/lib/chart';
import {
  monthNumber,
  shortMonth,
  type YearMonth,
} from '@dunari/core/lib/month';
import { MOTION } from '../../../../brand/theme';
import { useGlide } from '../../motion';
import { useSeen } from '../../viewport';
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

export const barSunk = (percent: number) => HEIGHT * (1 - percent / 100);

export interface BarSeries {
  label: string;
  color: string;
}

interface Props {
  title: string;
  series: [BarSeries, BarSeries];
  rows: { month: YearMonth; cents: [number, number] }[];
}

interface BarProps {
  id: string;
  color: string;
  percent: number;
  seen: boolean;
}

function Bar({ id, color, percent, seen }: BarProps) {
  const sunk = useGlide(barSunk(percent), {
    from: HEIGHT,
    seen,
    duration: MOTION.duration.count,
  });
  return (
    <Animated.View
      testID={id}
      style={[
        styles.bar,
        { backgroundColor: color, transform: [{ translateY: sunk }] },
      ]}
    />
  );
}

export function MonthBars({ title, series, rows }: Props) {
  const { colors } = useTheme();
  const peak = Math.max(...rows.flatMap((row) => row.cents));
  const { seen, ref, look } = useSeen();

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
          <View key={monthNumber(row.month)} style={styles.column}>
            <View style={[styles.bars, { borderColor: colors.border }]}>
              {row.cents.map((cents, index) => (
                <Bar
                  key={series[index].label}
                  id={`bar-${row.month}-${index}`}
                  color={series[index].color}
                  percent={barPercent(cents, peak)}
                  seen={seen}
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
    overflow: 'hidden',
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
    height: '100%',
    borderTopLeftRadius: RADIUS.control,
    borderTopRightRadius: RADIUS.control,
  },
  month: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.caption,
  },
});
