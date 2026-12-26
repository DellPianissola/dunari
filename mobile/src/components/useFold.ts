import { useRef, useState } from 'react';
import { Animated } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { EASE_IN_OUT, useReducedMotion } from '../motion';
import type { ViewRef } from './layer';
import { placeOf } from './rowPlaces';

export function useFold(open: boolean, onToggle: () => void) {
  const still = useReducedMotion();
  const content = useRef<ViewRef>(null);
  const [height] = useState(() => new Animated.Value(0));
  const [moving, setMoving] = useState(false);

  const toggle = () => {
    onToggle();
    if (still || !content.current) return;
    const full = placeOf(content.current).height;
    if (!moving) height.setValue(open ? full : 0);
    setMoving(true);
    Animated.timing(height, {
      toValue: open ? 0 : full,
      duration: MOTION.duration.slow,
      easing: EASE_IN_OUT,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) setMoving(false);
    });
  };

  return {
    toggle,
    fold: { open, content, height: moving ? height : open ? undefined : 0 },
  };
}
