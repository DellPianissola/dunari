import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { useReducedMotion } from '../motion';
import { SPACING } from '../theme/theme';

const [X1, Y1, X2, Y2] = MOTION.easeOutPoints;
export const EASE_OUT = Easing.bezier(X1, Y1, X2, Y2);
const DISTANCE = SPACING[8];

interface EntranceProps {
  from: -1 | 0 | 1;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

function Entrance({ from, style, children }: EntranceProps) {
  const still = useReducedMotion() || from === 0;
  const [progress] = useState(() => new Animated.Value(still ? 1 : 0));

  useEffect(() => {
    const entering = Animated.timing(progress, {
      toValue: 1,
      duration: MOTION.duration.slow,
      easing: EASE_OUT,
      useNativeDriver: true,
    });
    entering.start();
    return () => entering.stop();
  }, [progress]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            {
              translateX: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [from * DISTANCE, 0],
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

interface Props {
  order: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export function Turn({ order, style, children }: Props) {
  const [seen, setSeen] = useState<{ order: string; from: -1 | 0 | 1 }>({
    order,
    from: 0,
  });
  if (seen.order !== order) {
    setSeen({ order, from: order > seen.order ? 1 : -1 });
  }

  return (
    <Entrance key={seen.order} from={seen.from} style={style}>
      {children}
    </Entrance>
  );
}
