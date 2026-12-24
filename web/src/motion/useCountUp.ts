import { type RefObject, useLayoutEffect, useRef } from 'react';
import { countAt } from '../../../brand/motion';
import { MOTION } from '../theme';
import { canAnimate } from './flip';

export function useCountUp<T extends HTMLElement>(
  value: number,
  write: (shown: number) => string,
): RefObject<T | null> {
  const element = useRef<T>(null);
  const shown = useRef(0);

  useLayoutEffect(() => {
    const text = element.current?.firstChild;
    const from = shown.current;
    if (
      !text ||
      from === value ||
      document.hidden ||
      !canAnimate(element.current)
    ) {
      shown.current = value;
      return;
    }
    const paint = (next: number) => {
      shown.current = next;
      text.nodeValue = write(next);
    };
    let started: number | null = null;
    let frame = requestAnimationFrame(function tick(now) {
      started ??= now;
      const progress = (now - started) / MOTION.duration.count;
      paint(countAt(from, value, progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    });
    paint(from);
    const land = () => {
      if (!document.hidden) return;
      cancelAnimationFrame(frame);
      paint(value);
    };
    document.addEventListener('visibilitychange', land);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', land);
    };
  }, [value, write]);

  return element;
}
