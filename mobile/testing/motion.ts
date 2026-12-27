import { StyleSheet, type ViewStyle } from 'react-native';

const helper = jest.requireActual<{
  default: { shouldUseNativeDriver: () => boolean };
}>('react-native/src/private/animated/NativeAnimatedHelper').default;

export const animateInJs = () =>
  jest.spyOn(helper, 'shouldUseNativeDriver').mockReturnValue(false);

export function shiftOf(style: unknown): number {
  const { transform = [] } = StyleSheet.flatten(style as ViewStyle) ?? {};
  return (transform as { translateY?: number }[]).reduce(
    (sum, { translateY = 0 }) => sum + translateY,
    0,
  );
}
