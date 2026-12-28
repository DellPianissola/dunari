import { type ReactNode, useState } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';
import { useGlide, useReducedMotion } from '../motion';
import { OPACITY, SPACING } from '../theme/theme';

export const SLIDE_ID = 'slide';

const NEAR = SPACING[5];

interface Props {
  order: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export function Slide({ order, style, children }: Props) {
  const still = useReducedMotion();
  const [shown, setShown] = useState({ order, slot: 0 });
  const at = useGlide(shown.slot);

  if (shown.order !== order) {
    const step = still ? 0 : order > shown.order ? 1 : -1;
    setShown({ order, slot: shown.slot + step });
  }

  const inputRange = [shown.slot - 1, shown.slot, shown.slot + 1];
  return (
    <Animated.View
      testID={SLIDE_ID}
      style={[
        style,
        {
          opacity: at.interpolate({
            inputRange,
            outputRange: [OPACITY.hint, 1, OPACITY.hint],
            extrapolate: 'clamp',
          }),
          transform: [
            {
              translateX: at.interpolate({
                inputRange,
                outputRange: [NEAR, 0, -NEAR],
                extrapolate: 'clamp',
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
