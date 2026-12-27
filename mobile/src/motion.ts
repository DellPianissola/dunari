import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useState,
  useRef,
  useSyncExternalStore,
} from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  type EasingFunction,
} from 'react-native';
import { MOTION } from '../../brand/theme';

const [X1, Y1, X2, Y2] = MOTION.easeOutPoints;
export const EASE_OUT = Easing.bezier(X1, Y1, X2, Y2);
const [IN_X, IN_Y, OUT_X, OUT_Y] = MOTION.easeInOutPoints;
export const EASE_IN_OUT = Easing.bezier(IN_X, IN_Y, OUT_X, OUT_Y);

let reduced = true;
let subscription: { remove: () => void } | null = null;
const listeners = new Set<() => void>();

function tell(next: boolean) {
  reduced = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!subscription) {
    subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      tell,
    );
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(tell)
      .catch(() => undefined);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    subscription?.remove();
    subscription = null;
  };
}

export const AtRest = createContext(false);
export const Offstage = createContext(false);

export function useReducedMotion(): boolean {
  const atRest = use(AtRest);
  const offstage = use(Offstage);
  return useSyncExternalStore(subscribe, () => reduced) || atRest || offstage;
}

interface Glide {
  from?: number;
  seen?: boolean;
  duration?: number;
  easing?: EasingFunction;
  onEnd?: () => void;
}

export function useGlide(
  to: number,
  {
    from = to,
    seen = true,
    duration = MOTION.duration.slow,
    easing = EASE_OUT,
    onEnd,
  }: Glide = {},
): Animated.Value {
  const still = useReducedMotion();
  const [at] = useState(() => new Animated.Value(still ? to : from));
  const rest = useRef<number | null>(still ? to : from);
  const ended = useEffectEvent(() => onEnd?.());
  const awaited = onEnd !== undefined;

  useEffect(() => {
    if (still) {
      at.setValue(to);
      rest.current = to;
      return;
    }
    if (!seen || (rest.current === to && !awaited)) return;
    rest.current = null;
    const gliding = Animated.timing(at, {
      toValue: to,
      duration,
      easing,
      useNativeDriver: true,
    });
    gliding.start(({ finished }) => {
      if (!finished) return;
      rest.current = to;
      ended();
    });
    return () => gliding.stop();
  }, [at, still, seen, to, duration, easing, awaited]);

  return at;
}

export type Run<T> = T & { progress: Animated.Value };

export function useRuns<T extends object>(easing: EasingFunction) {
  const [runs, setRuns] = useState<Run<T>[]>([]);
  const run = (what: T) => {
    const progress = new Animated.Value(0);
    setRuns((current) => [...current, { ...what, progress }]);
    Animated.timing(progress, {
      toValue: 1,
      duration: MOTION.duration.slow,
      easing,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      setRuns((current) =>
        current.filter((item) => item.progress !== progress),
      );
    });
  };
  return [runs, run] as const;
}

export type Resize = Run<{ by: number }>;

export const shiftOf = (runs: Resize[], sign = 1) =>
  runs.map(({ progress, by }) => ({
    translateY: progress.interpolate({
      inputRange: [0, 1],
      outputRange: [sign * by, 0],
    }),
  }));

export function usePress() {
  const [scale] = useState(() => new Animated.Value(1));
  const still = useReducedMotion();
  const press = (toValue: number) => {
    if (still) return;
    Animated.timing(scale, {
      toValue,
      duration: MOTION.duration.fast,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  };
  return {
    scale,
    onPressIn: () => press(MOTION.scale.press),
    onPressOut: () => press(1),
  };
}
