import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { MOTION } from '../../../brand/theme';
import { EASE_IN_OUT, OnScreen, useReducedMotion } from '../motion';
import { useSeen } from '../viewport';

export const GROW_ID = 'grow';
export const GROW_CONTENT_ID = 'grow-content';

interface Props {
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export function Grow({ style, contentStyle, children }: Props) {
  const still = useReducedMotion();
  const { seen, ref, look } = useSeen(0, true);
  const calm = useRef(still);
  const [content, setContent] = useState<number | null>(null);
  const [height, setHeight] = useState<Animated.Value | null>(null);

  useEffect(() => {
    calm.current = still || !seen;
  }, [still, seen]);
  useEffect(() => {
    if (content === null || !height) return;
    if (calm.current) {
      height.setValue(content);
      return;
    }
    const growing = Animated.timing(height, {
      toValue: content,
      duration: MOTION.duration.slow,
      easing: EASE_IN_OUT,
      useNativeDriver: false,
    });
    growing.start();
    return () => growing.stop();
  }, [content, height]);

  return (
    <Animated.View
      ref={ref}
      collapsable={false}
      testID={GROW_ID}
      style={[styles.window, style, height && !still ? { height } : null]}
    >
      <View
        testID={GROW_CONTENT_ID}
        style={contentStyle}
        onLayout={(event) => {
          const next = event.nativeEvent.layout.height;
          setContent(next);
          look();
          if (!height) setHeight(new Animated.Value(next));
        }}
      >
        <OnScreen value={seen}>{children}</OnScreen>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  window: {
    overflow: 'hidden',
  },
});
