import { useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  areaPath,
  linePath,
  linePoints,
  type Point,
  pointAt,
} from '@dunari/core/lib/chart';
import { easeOut } from '../../../../brand/motion';
import { EASE_IN_OUT, useFollow, useGlide } from '../../motion';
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
const MARKER_BORDER = 2;
export const MARKER_SIZE = 12;
const LABEL_WIDTH = TOUCH_MIN;
const LABEL_HEIGHT = SPACING[5];

export const LINE_MARKER_ID = 'line-marker';
export const LINE_PATH_ID = 'line-path';

function Marker({ x, y, led }: Point & { led: boolean }) {
  const { colors } = useTheme();
  const glide = { easing: EASE_IN_OUT, ...(led ? { duration: 0 } : {}) };
  const left = useGlide(x - MARKER_SIZE / 2, glide);
  const top = useGlide(y - MARKER_SIZE / 2, glide);
  return (
    <Animated.View
      testID={LINE_MARKER_ID}
      style={[
        styles.marker,
        { backgroundColor: colors.accent, borderColor: colors.surface },
        { transform: [{ translateX: left }, { translateY: top }] },
      ]}
    />
  );
}

function reshaped(from: number[], to: number[], progress: number): number[] {
  if (progress >= 1 || from.length !== to.length) return to;
  const done = easeOut(progress);
  return to.map((height, index) => from[index] + (height - from[index]) * done);
}

interface Props {
  label: string;
  values: number[];
  labels: (string | null)[];
  highlight: number;
}

export function LineChart({ label, values, labels, highlight }: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const settled = width > 0 ? linePoints(values, width, HEIGHT, INSET) : [];
  const heights = settled.map((point) => point.y);
  const followed = useFollow([...heights, highlight], heights.join(), reshaped);
  const drawn = followed.length > heights.length ? followed : heights;
  const reshaping = heights.some((height, index) => drawn[index] !== height);
  const points = settled.map(({ x }, index) => ({ x, y: drawn[index] }));
  const marked = reshaping
    ? pointAt(points, drawn[heights.length])
    : settled[highlight];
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
            testID={LINE_PATH_ID}
            d={linePath(points)}
            stroke={colors.accent}
            strokeWidth={LINE_WIDTH}
            strokeLinejoin="round"
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
        {marked ? <Marker {...marked} led={reshaping} /> : null}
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
  marker: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: MARKER_SIZE,
    height: MARKER_SIZE,
    borderWidth: MARKER_BORDER,
    borderRadius: MARKER_SIZE / 2,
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
