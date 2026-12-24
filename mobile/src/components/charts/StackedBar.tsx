import { StyleSheet, Text, View } from 'react-native';
import { useChartTween } from '../../viewport';
import { FONT_SIZE, FONTS, RADIUS, SPACING, useTheme } from '../../theme/theme';

const HEIGHT = SPACING[7] + SPACING[0];
const LABEL_FROM_PERCENT = 14;

export interface BarSegment {
  key: string;
  color: string;
  percent: number;
}

export function StackedBar({ segments }: { segments: BarSegment[] }) {
  const { colors } = useTheme();
  const {
    figures: widths,
    ref,
    look,
  } = useChartTween(
    Object.fromEntries(
      segments.map((segment) => [segment.key, segment.percent]),
    ),
  );

  return (
    <View
      ref={ref}
      onLayout={look}
      style={[styles.bar, { backgroundColor: colors.surfaceRaised }]}
    >
      {segments.map((segment) => (
        <View
          key={segment.key}
          style={[
            styles.segment,
            {
              width: `${widths[segment.key] ?? 0}%`,
              backgroundColor: segment.color,
            },
          ]}
        >
          {segment.percent >= LABEL_FROM_PERCENT ? (
            <Text
              numberOfLines={1}
              style={[styles.label, { color: colors.onAccent }]}
            >
              {segment.percent}%
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: HEIGHT,
    flexDirection: 'row',
    borderRadius: RADIUS.control,
    overflow: 'hidden',
  },
  segment: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.small,
  },
});
