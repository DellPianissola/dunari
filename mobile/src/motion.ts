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
  LayoutAnimation,
} from 'react-native';
import { easeOut } from '../../brand/motion';
import { MOTION } from '../../brand/theme';

const [X1, Y1, X2, Y2] = MOTION.easeOutPoints;
export const EASE_OUT = Easing.bezier(X1, Y1, X2, Y2);
const [IN_X, IN_Y, OUT_X, OUT_Y] = MOTION.easeInOutPoints;
export const EASE_IN_OUT = Easing.bezier(IN_X, IN_Y, OUT_X, OUT_Y);

const SETTLE = LayoutAnimation.create(
  MOTION.duration.base,
  LayoutAnimation.Types.easeInEaseOut,
  LayoutAnimation.Properties.opacity,
);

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
export const OnScreen = createContext(true);

export function useReducedMotion(): boolean {
  const atRest = use(AtRest);
  return useSyncExternalStore(subscribe, () => reduced) || atRest;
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
  const ended = useEffectEvent(() => onEnd?.());

  useEffect(() => {
    if (still) {
      at.setValue(to);
      return;
    }
    if (!seen) return;
    const gliding = Animated.timing(at, {
      toValue: to,
      duration,
      easing,
      useNativeDriver: true,
    });
    gliding.start(({ finished }) => {
      if (finished) ended();
    });
    return () => gliding.stop();
  }, [at, still, seen, to, duration, easing]);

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

export function useSettle(): () => void {
  const still = useReducedMotion();
  return () => {
    if (!still) LayoutAnimation.configureNext(SETTLE);
  };
}

type Tick = (now: number) => boolean;

const ticks = new Set<Tick>();
let beating: number | null = null;

function beat(now: number) {
  ticks.forEach((tick) => {
    if (!tick(now)) ticks.delete(tick);
  });
  beating = ticks.size > 0 ? requestAnimationFrame(beat) : null;
}

export function eachFrame(tick: Tick): () => void {
  ticks.add(tick);
  beating ??= requestAnimationFrame(beat);
  return () => {
    ticks.delete(tick);
    if (ticks.size > 0 || beating === null) return;
    cancelAnimationFrame(beating);
    beating = null;
  };
}

export type Figures = Record<string, number>;

export function tweened(from: Figures, to: Figures, progress: number): Figures {
  if (progress >= 1) return to;
  const share = easeOut(progress);
  return Object.fromEntries(
    Object.entries(to).map(([key, end]) => {
      const start = from[key] ?? 0;
      return [key, start + (end - start) * share];
    }),
  );
}

export function useTween(
  target: Figures,
  seen = true,
  resting = false,
): Figures {
  const still = useReducedMotion() || resting;
  const goal = JSON.stringify(target);
  const [shown, setShown] = useState<Figures>(() => (still ? target : {}));
  const current = useRef(shown);
  if (still && JSON.stringify(shown) !== goal) setShown(target);

  useEffect(() => {
    const to = JSON.parse(goal) as Figures;
    if (still) {
      current.current = to;
      return;
    }
    if (!seen) return;
    const from = current.current;
    const settled = JSON.stringify(from) === goal;
    let started: number | null = null;
    return eachFrame((now) => {
      if (started === null) started = now;
      const progress = settled ? 1 : (now - started) / MOTION.duration.count;
      current.current = tweened(from, to, progress);
      setShown(current.current);
      return progress < 1;
    });
  }, [goal, still, seen]);

  return still ? target : shown;
}

export function useCount(value: number): number {
  const onScreen = use(OnScreen);
  return Math.round(useTween({ value }, true, !onScreen).value ?? 0);
}
