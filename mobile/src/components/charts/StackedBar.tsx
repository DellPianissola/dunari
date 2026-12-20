import { StyleSheet, Text, View } from 'react-native';
import { FONT_SIZE, FONTS, RADIUS, SPACING, useTheme } from '../../theme/theme';

const HEIGHT = SPACING[7] + SPACING[0];
const LABEL_FROM_PERCENT = 14;

export interface BarSegment {
  key: string;
  color: string;
  weight: number;
  percent: number;
}

export function StackedBar({ segments }: { segments: BarSegment[] }) {
  const { colors } = useTheme();

  return (
    <View style={[styles.bar, { backgroundColor: colors.surfaceRaised }]}>
      {segments.map((segment) => (
        <View
          key={segment.key}
          style={[
            styles.segment,
            { flex: segment.weight, backgroundColor: segment.color },
          ]}
        >
          {segment.percent >= LABEL_FROM_PERCENT ? (
            <Text style={[styles.label, { color: colors.onAccent }]}>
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
