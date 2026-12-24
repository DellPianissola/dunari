import { useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { useGlide } from '../motion';
import { PILL_RADIUS, SPACING, useTheme } from '../theme/theme';
import { useSeen } from '../viewport';

const FULL = 100;

interface Props {
  label: string;
  percent: number;
  color: string;
}

export function Meter({ label, percent, color }: Props) {
  const { colors } = useTheme();
  const now = Math.min(Math.max(percent, 0), FULL);
  const { seen, ref, look } = useSeen();
  const [width, setWidth] = useState(0);
  const shown = useGlide(now, {
    from: 0,
    seen,
    duration: MOTION.duration.count,
  });

  return (
    <View
      ref={ref}
      onLayout={(event) => {
        setWidth(event.nativeEvent.layout.width);
        look();
      }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: FULL, now }}
      style={[styles.track, { backgroundColor: colors.surfaceRaised }]}
    >
      <Animated.View
        style={[
          styles.fill,
          {
            opacity: width > 0 ? 1 : 0,
            backgroundColor: color,
            transform: [
              {
                translateX: shown.interpolate({
                  inputRange: [0, FULL],
                  outputRange: [-width, 0],
                }),
              },
            ],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: SPACING[2],
    borderRadius: PILL_RADIUS,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: PILL_RADIUS,
  },
});
