import { type RefObject, useLayoutEffect, useRef } from 'react';
import { easeOut } from '../../../brand/motion';
import { MOTION } from '../theme';
import { canAnimate, play, settle } from './flip';

const SCALE = 'scale';
const STEPS = 12;

function shownScale(element: HTMLElement): number {
  const { m11 } = new DOMMatrixReadOnly(getComputedStyle(element).transform);
  return m11 || 1;
}

export function useWidthMotion<T extends HTMLElement>(
  content: string,
): RefObject<T | null> {
  const element = useRef<T>(null);
  const settled = useRef<number | null>(null);

  useLayoutEffect(() => {
    const node = element.current;
    const inner = node?.firstElementChild;
    if (!node) return;
    const to = node.offsetWidth;
    const last = settled.current;
    settled.current = to;
    if (last === null || !canAnimate(node)) return;
    if (!(inner instanceof HTMLElement) || to === 0) return;
    const from = last * shownScale(node);
    if (from === to) return;

    const style = getComputedStyle(node);
    const edge = inner.offsetWidth + parseFloat(style.paddingRight || '0');
    node.style.transformOrigin = '100% 50%';
    inner.style.transformOrigin = `${edge}px 50%`;
    const scales = Array.from({ length: STEPS + 1 }, (_, step) => {
      const width = from + (to - from) * easeOut(step / STEPS);
      return width / to;
    });
    const timing = { duration: MOTION.duration.base, easing: 'linear' };
    for (const [target, write] of [
      [node, (scale: number) => scale],
      [inner, (scale: number) => 1 / scale],
    ] as const) {
      settle(target, SCALE);
      play(
        target,
        SCALE,
        scales.map((scale) => ({ transform: `scaleX(${write(scale)})` })),
        timing,
      );
    }
  }, [content]);

  return element;
}
