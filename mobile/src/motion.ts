import { useEffect, useState, useRef, useSyncExternalStore } from 'react';
import { AccessibilityInfo, LayoutAnimation } from 'react-native';
import { easeOut } from '../../brand/motion';
import { MOTION } from '../../brand/theme';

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

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, () => reduced);
}

export function useSettle(): () => void {
  const still = useReducedMotion();
  return () => {
    if (!still) LayoutAnimation.configureNext(SETTLE);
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

export function useTween(target: Figures, seen = true): Figures {
  const still = useReducedMotion();
  const goal = JSON.stringify(target);
  const [shown, setShown] = useState<Figures>(() => (still ? target : {}));
  const current = useRef(shown);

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
  return Math.round(useTween({ value }).value ?? 0);
}
