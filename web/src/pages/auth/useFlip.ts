import { type RefObject, useLayoutEffect, useRef } from 'react';
import { MOTION } from '../../theme';

interface Box {
  top: number;
  height: number;
}

type Target = RefObject<HTMLElement | null>;

const FLIP = 'dunari-flip';
const MOTION_ALLOWED = '(prefers-reduced-motion: no-preference)';
const FALLBACK_EASING = 'ease-out';
const TIMING = { duration: MOTION.duration.spring, easing: MOTION.spring };

function canAnimate(element: HTMLElement | null): element is HTMLElement {
  return (
    typeof element?.animate === 'function' &&
    typeof DOMMatrixReadOnly === 'function' &&
    window.matchMedia?.(MOTION_ALLOWED).matches
  );
}

function stretch(was: Box, now: Box): string | null {
  return was.height === now.height || now.height === 0
    ? null
    : `scaleY(${was.height / now.height})`;
}

function shift(was: Box, now: Box): string | null {
  return was.top === now.top ? null : `translateY(${was.top - now.top}px)`;
}

function settle(element: HTMLElement) {
  element
    .getAnimations()
    .filter((animation) => animation.id === FLIP)
    .forEach((animation) => animation.cancel());
}

function play(element: HTMLElement, from: string) {
  const frames = [{ transform: from }, { transform: 'none' }];
  try {
    element.animate(frames, TIMING).id = FLIP;
  } catch {
    element.animate(frames, { ...TIMING, easing: FALLBACK_EASING }).id = FLIP;
  }
}

export function useFlip(scaled: Target, moved: Target, trigger: unknown) {
  const resting = useRef(new Map<HTMLElement, Box>());
  const last = useRef(trigger);

  useLayoutEffect(() => {
    const surface = scaled.current;
    if (!canAnimate(surface)) return;

    const changed = last.current !== trigger;
    last.current = trigger;
    const shifted = Array.from(moved.current?.children ?? []) as HTMLElement[];
    const seen = new Map<HTMLElement, Box>();

    for (const part of [surface, ...shifted]) {
      const { m22: scale, m42: offset } = new DOMMatrixReadOnly(
        getComputedStyle(part).transform,
      );
      const rect = part.getBoundingClientRect();
      const now = { top: rect.top - offset, height: rect.height / scale };
      const rest = resting.current.get(part);
      seen.set(part, now);
      if (!changed || !rest) continue;

      const was = { top: rest.top + offset, height: rest.height * scale };
      const from = part === surface ? stretch(was, now) : shift(was, now);
      settle(part);
      if (from) play(part, from);
    }
    resting.current = seen;
  });
}
