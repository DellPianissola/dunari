import { StyleSheet, View } from 'react-native';
import { PILL_RADIUS, SPACING, useTheme } from '../theme/theme';

const FULL = 100;

interface Props {
  label: string;
  percent: number;
  color: string;
}

export function Meter({ label, percent, color }: Props) {
  const { colors } = useTheme();
  const now = Math.min(Math.max(percent, 0), FULL);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: FULL, now }}
      style={[styles.track, { backgroundColor: colors.surfaceRaised }]}
    >
      <View
        style={[styles.fill, { width: `${now}%`, backgroundColor: color }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: SPACING[1],
    borderRadius: PILL_RADIUS,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: PILL_RADIUS,
  },
});
