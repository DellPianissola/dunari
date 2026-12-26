import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { MOTION } from '../../../brand/theme';
import { EASE_IN_OUT, useReducedMotion } from '../motion';
import { loose } from './loose';

export const GROW_ID = 'grow';
export const GROW_CONTENT_ID = 'grow-content';

interface Props {
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export function Grow({ style, contentStyle, children }: Props) {
  const still = useReducedMotion();
  const calm = useRef(still);
  const [content, setContent] = useState<number | null>(null);
  const [height, setHeight] = useState<Animated.Value | null>(null);

  useEffect(() => {
    calm.current = still;
  }, [still]);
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

  const fixed = height && !still;
  return (
    <Animated.View
      collapsable={false}
      testID={GROW_ID}
      style={[styles.window, style, fixed ? { height } : null]}
    >
      <View
        testID={GROW_CONTENT_ID}
        style={[contentStyle, fixed ? loose : null]}
        onLayout={(event) => {
          const next = event.nativeEvent.layout.height;
          setContent(next);
          if (!height) setHeight(new Animated.Value(next));
        }}
      >
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  window: {
    overflow: 'hidden',
  },
});
