import { MOTION } from '../theme';

export const MOTION_ALLOWED = '(prefers-reduced-motion: no-preference)';
const FALLBACK_EASING = 'ease-out';

export interface Offset {
  x: number;
  y: number;
  scaleY: number;
}

export function canAnimate(
  element: HTMLElement | null | undefined,
): element is HTMLElement {
  return (
    typeof element?.animate === 'function' &&
    typeof DOMMatrixReadOnly === 'function' &&
    window.matchMedia?.(MOTION_ALLOWED).matches
  );
}

export function offsetOf(element: HTMLElement): Offset {
  const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
  return { x: matrix.m41, y: matrix.m42, scaleY: matrix.m22 };
}

export function settle(element: HTMLElement, id: string) {
  element
    .getAnimations()
    .filter((animation) => animation.id === id)
    .forEach((animation) => animation.cancel());
}

export function play(
  element: HTMLElement,
  id: string,
  frames: Keyframe[],
  timing: KeyframeAnimationOptions,
): Animation {
  let animation: Animation;
  try {
    animation = element.animate(frames, timing);
  } catch {
    animation = element.animate(frames, { ...timing, easing: FALLBACK_EASING });
  }
  animation.id = id;
  return animation;
}

export const SPRING = {
  duration: MOTION.duration.spring,
  easing: MOTION.spring,
};
