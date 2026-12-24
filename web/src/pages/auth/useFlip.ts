import { type RefObject, useLayoutEffect, useRef } from 'react';
import { canAnimate, offsetOf, play, settle, SPRING } from '../../motion/flip';

interface Box {
  top: number;
  height: number;
}

type Target = RefObject<HTMLElement | null>;

const FLIP = 'dunari-flip';

function stretch(was: Box, now: Box): string | null {
  return was.height === now.height || now.height === 0
    ? null
    : `scaleY(${was.height / now.height})`;
}

function shift(was: Box, now: Box): string | null {
  return was.top === now.top ? null : `translateY(${was.top - now.top}px)`;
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
      const offset = offsetOf(part);
      const rect = part.getBoundingClientRect();
      const now = {
        top: rect.top - offset.y,
        height: rect.height / offset.scaleY,
      };
      const rest = resting.current.get(part);
      seen.set(part, now);
      if (!changed || !rest) continue;

      const was = {
        top: rest.top + offset.y,
        height: rest.height * offset.scaleY,
      };
      const from = part === surface ? stretch(was, now) : shift(was, now);
      settle(part, FLIP);
      if (from) {
        play(part, FLIP, [{ transform: from }, { transform: 'none' }], SPRING);
      }
    }
    resting.current = seen;
  });
}
