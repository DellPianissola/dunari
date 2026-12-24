import { Children, type ReactNode, use, useEffect, useState } from 'react';
import {
  Animated,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { MOTION } from '../../../brand/theme';
import { AtRest, EASE_IN_OUT, OnScreen, useReducedMotion } from '../motion';
import { useTheme } from '../theme/theme';
import { Turn } from './Turn';

export const LEAVING_ROWS_ID = 'leaving-rows';

interface LeavingProps {
  ground: 'surface' | 'background';
  style?: StyleProp<ViewStyle>;
  onGone: () => void;
  children: ReactNode;
}

function LeavingRows({ ground, style, onGone, children }: LeavingProps) {
  const { colors } = useTheme();
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const leaving = Animated.timing(opacity, {
      toValue: 0,
      duration: MOTION.duration.slow,
      easing: EASE_IN_OUT,
      // On the native thread it would run ahead of the height in Grow.
      useNativeDriver: false,
    });
    leaving.start(({ finished }) => {
      if (finished) onGone();
    });
    return () => leaving.stop();
  }, [opacity, onGone]);

  return (
    <Animated.View
      testID={LEAVING_ROWS_ID}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.leaving,
        style,
        { backgroundColor: colors[ground], opacity },
      ]}
    >
      <AtRest value>{children}</AtRest>
    </Animated.View>
  );
}

interface Props {
  order?: string;
  empty?: ReactNode;
  ground?: 'surface' | 'background';
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export function Rows({
  order = '',
  empty,
  ground = 'surface',
  style,
  children,
}: Props) {
  const still = useReducedMotion();
  const onScreen = use(OnScreen);
  const count = Children.toArray(children).length;
  const [seen, setSeen] = useState({ children, count });
  const [leaving, setLeaving] = useState<{ id: number; rows: ReactNode }>({
    id: 0,
    rows: null,
  });
  const [gone] = useState(() => () => {
    setLeaving(({ id }) => ({ id, rows: null }));
  });

  if (seen.children !== children) {
    setSeen({ children, count });
    if (count < seen.count && onScreen && !still) {
      setLeaving({ id: leaving.id + 1, rows: seen.children });
    }
  }

  return (
    <View>
      <Turn order={order} style={style}>
        {count === 0 ? empty : children}
      </Turn>
      {leaving.rows ? (
        <LeavingRows
          key={leaving.id}
          ground={ground}
          style={style}
          onGone={gone}
        >
          {leaving.rows}
        </LeavingRows>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  leaving: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
});
