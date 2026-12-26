import { Animated, StyleSheet, Text, View } from 'react-native';
import { useReveal } from '../../viewport';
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
  const { grown, ref, look } = useReveal();

  return (
    <View
      ref={ref}
      onLayout={look}
      style={[styles.bar, { backgroundColor: colors.surfaceRaised }]}
    >
      <Animated.View
        style={[styles.segments, { transform: [{ scaleX: grown }] }]}
      >
        {segments.map((segment) => (
          <View
            key={segment.key}
            style={[
              styles.segment,
              {
                width: `${segment.percent}%`,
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
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: HEIGHT,
    borderRadius: RADIUS.control,
    overflow: 'hidden',
  },
  segments: {
    flex: 1,
    flexDirection: 'row',
    transformOrigin: 'left',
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
