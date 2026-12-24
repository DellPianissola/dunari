import { memo, type ReactNode, useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { donutArcs } from '@dunari/core/lib/chart';
import { MOTION } from '../../../../brand/theme';
import { useReducedMotion } from '../../motion';
import { useSeen } from '../../viewport';
import { SPACING, useTheme } from '../../theme/theme';
import { EASE_OUT } from '../Turn';

const SIZE = 148;
const STROKE = 22;
const CENTER = SIZE / 2;
const RING_RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const DASH = [CIRCUMFERENCE, CIRCUMFERENCE];
const TOP = -90;

export interface DonutSegment {
  key: string;
  color: string;
  weight: number;
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface ArcProps {
  color: string;
  hidden: number;
  seen: boolean;
}

const Arc = memo(function Arc({ color, hidden, seen }: ArcProps) {
  const still = useReducedMotion();
  const [offset] = useState(
    () => new Animated.Value(still ? hidden : CIRCUMFERENCE),
  );

  useEffect(() => {
    if (still) {
      offset.setValue(hidden);
      return;
    }
    if (!seen) return;
    const sweep = Animated.timing(offset, {
      toValue: hidden,
      duration: MOTION.duration.count,
      easing: EASE_OUT,
      useNativeDriver: true,
    });
    sweep.start();
    return () => sweep.stop();
  }, [offset, hidden, seen, still]);

  return (
    <AnimatedCircle
      cx={CENTER}
      cy={CENTER}
      r={RING_RADIUS}
      stroke={color}
      strokeWidth={STROKE}
      strokeDasharray={DASH}
      strokeDashoffset={offset}
      rotation={TOP}
      origin={`${CENTER}, ${CENTER}`}
      fill="none"
    />
  );
});

interface Props {
  label: string;
  segments: DonutSegment[];
  children: ReactNode;
}

export function Donut({ label, segments, children }: Props) {
  const { colors } = useTheme();
  const { seen, ref, look } = useSeen();
  const arcs = donutArcs(
    segments.map((segment) => segment.weight),
    CIRCUMFERENCE,
  );
  // Each arc starts at the top, so the longest goes under the others.
  const layers = segments
    .map(({ key, color }, index) => ({
      key,
      color,
      hidden: CIRCUMFERENCE - arcs[index].offset - arcs[index].length,
    }))
    .reverse();

  return (
    <View ref={ref} onLayout={look} style={styles.donut}>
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
          {layers.map(({ key, color, hidden }) => (
            <Arc key={key} color={color} hidden={hidden} seen={seen} />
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
