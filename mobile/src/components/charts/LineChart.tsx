import { useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { areaPath, linePath, linePoints } from '@dunari/core/lib/chart';
import { useReveal } from '../../viewport';
import {
  FONT_SIZE,
  FONTS,
  OPACITY,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../../theme/theme';

const HEIGHT = 96;
const INSET = SPACING[2];
const LINE_WIDTH = 2.5;
const MARKER_RADIUS = 5;
const MARKER_BORDER = 2;
const LABEL_WIDTH = TOUCH_MIN;
const LABEL_HEIGHT = SPACING[5];

interface Props {
  label: string;
  values: number[];
  labels: (string | null)[];
  highlight: number;
}

export function LineChart({ label, values, labels, highlight }: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const points = width > 0 ? linePoints(values, width, HEIGHT, INSET) : [];
  const marked = points[highlight];
  const { grown, ref, look } = useReveal();

  return (
    <View
      ref={ref}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={styles.chart}
      onLayout={(event) => {
        setWidth(event.nativeEvent.layout.width);
        look();
      }}
    >
      <Animated.View style={[styles.plot, { transform: [{ scaleY: grown }] }]}>
        <Svg width={width} height={HEIGHT}>
          <Path
            d={areaPath(points, HEIGHT)}
            fill={colors.accent}
            fillOpacity={OPACITY.categoryTint}
          />
          <Path
            d={linePath(points)}
            stroke={colors.accent}
            strokeWidth={LINE_WIDTH}
            strokeLinejoin="round"
            strokeLinecap="round"
            fill="none"
          />
          {marked ? (
            <Circle
              cx={marked.x}
              cy={marked.y}
              r={MARKER_RADIUS}
              fill={colors.accent}
              stroke={colors.surface}
              strokeWidth={MARKER_BORDER}
            />
          ) : null}
        </Svg>
      </Animated.View>
      <View style={styles.labels}>
        {points.map((point, index) =>
          labels[index] ? (
            <Text
              key={index}
              style={[
                styles.label,
                { color: colors.muted, left: point.x - LABEL_WIDTH / 2 },
              ]}
            >
              {labels[index]}
            </Text>
          ) : null,
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: {
    gap: SPACING[0],
  },
  plot: {
    transformOrigin: 'bottom',
  },
  labels: {
    height: LABEL_HEIGHT,
  },
  label: {
    position: 'absolute',
    width: LABEL_WIDTH,
    textAlign: 'center',
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.micro,
  },
});
