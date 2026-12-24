import { MOTION } from './theme';

const SOLVER_STEPS = 20;

export function bezierEase(points: number[]): (progress: number) => number {
  const [x1, y1, x2, y2] = points;
  const at = (a: number, b: number, t: number) =>
    3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;
  return (progress) => {
    if (progress <= 0) return 0;
    if (progress >= 1) return 1;
    let low = 0;
    let high = 1;
    for (let step = 0; step < SOLVER_STEPS; step += 1) {
      const middle = (low + high) / 2;
      if (at(x1, x2, middle) < progress) low = middle;
      else high = middle;
    }
    return at(y1, y2, (low + high) / 2);
  };
}

export const easeOut = bezierEase(MOTION.easeOutPoints);

export function countAt(from: number, to: number, progress: number): number {
  if (progress >= 1) return to;
  return Math.round(from + (to - from) * easeOut(progress));
}
