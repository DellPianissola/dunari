import { act } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, type ViewStyle } from 'react-native';
import { forgetMoves } from '../src/motion';

const helper = jest.requireActual<{
  default: { shouldUseNativeDriver: () => boolean };
}>('react-native/src/private/animated/NativeAnimatedHelper').default;

export const animateInJs = () =>
  jest.spyOn(helper, 'shouldUseNativeDriver').mockReturnValue(false);

export function unsettled() {
  animateInJs();
  jest.useFakeTimers();
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(false);
  return {
    pass: (ms: number) =>
      act(async () => {
        await jest.advanceTimersByTimeAsync(ms);
      }),
  };
}

export function settle() {
  forgetMoves();
  jest.restoreAllMocks();
  jest.useRealTimers();
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true);
}

export function shiftOf(style: unknown): number {
  const { transform = [] } = StyleSheet.flatten(style as ViewStyle) ?? {};
  return (transform as { translateY?: number }[]).reduce(
    (sum, { translateY = 0 }) => sum + translateY,
    0,
  );
}
