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
import { countAt } from '../../brand/motion';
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

let movingUntil = 0;
const moves = (ms: number) => {
  movingUntil = Math.max(movingUntil, Date.now() + ms);
};
export const forgetMoves = () => {
  movingUntil = 0;
};

export const AtRest = createContext(false);
export const Offstage = createContext(false);

export function useReducedMotion(): boolean {
  const atRest = use(AtRest);
  const offstage = use(Offstage);
  return useSyncExternalStore(subscribe, () => reduced) || atRest || offstage;
}

export interface Glide {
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
    if (still || duration === 0) {
      at.setValue(to);
      rest.current = to;
      return;
    }
    if (!seen || (rest.current === to && !awaited)) return;
    rest.current = null;
    moves(duration);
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

interface Wave {
  progress: Animated.Value;
  easing: EasingFunction;
  ended: (() => void)[];
}

let rising: Wave | null = null;

// Runs asked in chained commits share one clock, or they drift apart by frames.
function waveOf(easing: EasingFunction): Wave {
  if (rising?.easing === easing) return rising;
  const wave: Wave = { progress: new Animated.Value(0), easing, ended: [] };
  rising = wave;
  void Promise.resolve().then(() => {
    if (rising === wave) rising = null;
    moves(MOTION.duration.slow);
    Animated.timing(wave.progress, {
      toValue: 1,
      duration: MOTION.duration.slow,
      easing,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) wave.ended.forEach((end) => end());
    });
  });
  return wave;
}

export function useRuns<T extends object>(easing: EasingFunction) {
  const [runs, setRuns] = useState<Run<T>[]>([]);
  const run = (what: T) => {
    const { progress, ended } = waveOf(easing);
    setRuns((current) => [...current, { ...what, progress }]);
    moves(MOTION.duration.slow);
    ended.push(() =>
      setRuns((current) =>
        current.filter((item) => item.progress !== progress),
      ),
    );
  };
  return [runs, run] as const;
}

export type Resize = Run<{ by: number }>;

type Span = ReturnType<Animated.Value['interpolate']>;
const spans = new WeakMap<Animated.Value, Map<string, Span>>();

export function between(
  progress: Animated.Value,
  start: number,
  end: number,
): Span {
  const made = spans.get(progress) ?? new Map<string, Span>();
  spans.set(progress, made);
  const key = `${start}:${end}`;
  const span =
    made.get(key) ??
    progress.interpolate({ inputRange: [0, 1], outputRange: [start, end] });
  made.set(key, span);
  return span;
}

export const shiftOf = (runs: Resize[], sign = 1) =>
  runs.map(({ progress, by }) => ({
    translateY: between(progress, sign * by, 0),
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

const LONGEST_STEP_MS = (1000 / 60) * 2;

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

export function afterStill(run: () => void, quietMs: number): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const wait = () => {
    timer = setTimeout(
      () => (ticks.size > 0 || Date.now() < movingUntil ? wait() : run()),
      quietMs,
    );
  };
  wait();
  return () => clearTimeout(timer);
}

export function useFollow<T>(
  value: T,
  key: string,
  mix: (from: T, to: T, progress: number) => T,
): T {
  const still = useReducedMotion();
  const [shown, setShown] = useState({ key, value });
  const at = useRef(value);
  const reached = useRef(key);
  const idle = useRef(true);
  if (still && shown.key !== key) setShown({ key, value });
  const aim = useEffectEvent(() => value);

  useEffect(() => {
    const from = at.current;
    const to = aim();
    if (still || reached.current === key) {
      at.current = to;
      reached.current = key;
      idle.current = true;
      return;
    }
    reached.current = key;
    idle.current = false;
    let last: number | null = null;
    let elapsed = 0;
    return eachFrame((now) => {
      elapsed += Math.min(now - (last ?? now), LONGEST_STEP_MS);
      last = now;
      const progress = elapsed / MOTION.duration.slow;
      at.current = mix(from, to, progress);
      setShown({ key, value: at.current });
      idle.current = progress >= 1 || at.current === to;
      return !idle.current;
    });
  }, [key, still, mix]);
  useEffect(() => {
    if (idle.current) at.current = value;
  });

  return still ? value : shown.value;
}

export const useCount = (value: number): number =>
  useFollow(value, String(value), countAt);
