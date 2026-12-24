import {
  createContext,
  use,
  useEffect,
  useState,
  useRef,
  useSyncExternalStore,
} from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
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

const RESIZE = {
  duration: MOTION.duration.slow,
  update: { type: LayoutAnimation.Types.easeInEaseOut },
};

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

export function useGlide(to: number): Animated.Value {
  const still = useReducedMotion();
  const [at] = useState(() => new Animated.Value(to));

  useEffect(() => {
    const gliding = Animated.timing(at, {
      toValue: to,
      duration: still ? 0 : MOTION.duration.slow,
      easing: EASE_OUT,
      useNativeDriver: true,
    });
    gliding.start();
    return () => gliding.stop();
  }, [at, still, to]);

  return at;
}

export function useSettle(): () => void {
  const still = useReducedMotion();
  return () => {
    if (!still) LayoutAnimation.configureNext(SETTLE);
  };
}

export function useResize(): () => void {
  const still = useReducedMotion();
  return () => {
    if (!still) LayoutAnimation.configureNext(RESIZE);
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
    let frame = requestAnimationFrame(function tick(now) {
      started ??= now;
      const progress = settled ? 1 : (now - started) / MOTION.duration.count;
      current.current = tweened(from, to, progress);
      setShown(current.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [goal, still, seen]);

  return still ? target : shown;
}

export function useCount(value: number): number {
  const onScreen = use(OnScreen);
  return Math.round(useTween({ value }, true, !onScreen).value ?? 0);
}
