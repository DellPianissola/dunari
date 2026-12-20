import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { donutArcs } from '@dunari/core/lib/chart';
import { SPACING, useTheme } from '../../theme/theme';

const SIZE = 148;
const STROKE = 22;
const CENTER = SIZE / 2;
const RING_RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const TOP = -90;

export interface DonutSegment {
  key: string;
  color: string;
  weight: number;
}

interface Props {
  label: string;
  segments: DonutSegment[];
  children: ReactNode;
}

export function Donut({ label, segments, children }: Props) {
  const { colors } = useTheme();
  const arcs = donutArcs(
    segments.map((segment) => segment.weight),
    CIRCUMFERENCE,
  );

  return (
    <View style={styles.donut}>
      <View accessible accessibilityRole="image" accessibilityLabel={label}>
        <Svg width={SIZE} height={SIZE}>
          <Circle
            cx={CENTER}
            cy={CENTER}
            r={RING_RADIUS}
            stroke={colors.surfaceRaised}
            strokeWidth={STROKE}
            fill="none"
          />
          {segments.map((segment, index) => (
            <Circle
              key={segment.key}
              cx={CENTER}
              cy={CENTER}
              r={RING_RADIUS}
              stroke={segment.color}
              strokeWidth={STROKE}
              strokeDasharray={[
                arcs[index].length,
                CIRCUMFERENCE - arcs[index].length,
              ]}
              strokeDashoffset={-arcs[index].offset}
              rotation={TOP}
              origin={`${CENTER}, ${CENTER}`}
              fill="none"
            />
          ))}
        </Svg>
      </View>
      <View style={styles.center}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  donut: {
    width: SIZE,
    height: SIZE,
    alignSelf: 'center',
  },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: STROKE + SPACING[0],
  },
});
