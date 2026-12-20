import { StyleSheet, View } from 'react-native';
import { SPACING } from '../theme/theme';

const SIZE = SPACING[3];

export function ColorDot({ color }: { color: string }) {
  return <View style={[styles.dot, { backgroundColor: color }]} />;
}

const styles = StyleSheet.create({
  dot: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
  },
});
