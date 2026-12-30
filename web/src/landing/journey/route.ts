import type { ChapterKey } from '../texts';
import { clamp } from './math';

export interface View {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Knot extends Point {
  scroll: number;
}

export type StopKey = ChapterKey | 'hero';

export interface Route {
  view: View;
  compact: boolean;
  length: number;
  ground: number;
  walkerX: number;
  depth: number;
  stops: Record<StopKey, { scroll: number; at: Point }>;
  burrow: { from: number; to: number };
  leap: { from: number; to: number; x: number; half: number };
  camp: number;
  dawn: { from: number; to: number };
  camera(scroll: number): Point;
}

const COMPACT_WIDTH = 760;
const GROUND = { wide: 0.76, compact: 0.9 };
const DEPTH = 1.3;

export function glide(knots: Knot[]): (scroll: number) => Point {
  const legs = knots.slice(1).map((knot, index) => {
    const from = knots[index];
    const length = knot.scroll - from.scroll;
    return {
      from,
      length,
      x: (knot.x - from.x) / length,
      y: (knot.y - from.y) / length,
    };
  });
  const pace = (index: number, axis: 'x' | 'y') => {
    const before = legs[index - 1]?.[axis] ?? legs[index][axis];
    const after = legs[index]?.[axis] ?? before;
    return before * after > 0 ? (2 * before * after) / (before + after) : 0;
  };

  return (scroll) => {
    const last = legs.length - 1;
    const found = legs.findIndex(
      ({ from, length }) => scroll < from.scroll + length,
    );
    const index = found < 0 ? last : found;
    const { from, length } = legs[index];
    const t = clamp((scroll - from.scroll) / length);
    const along = (axis: 'x' | 'y') =>
      from[axis] +
      length *
        (t * (1 - t) ** 2 * pace(index, axis) +
          t * t * (3 - 2 * t) * legs[index][axis] -
          t * t * (1 - t) * pace(index + 1, axis));
    return { x: along('x'), y: along('y') };
  };
}

export function planRoute(view: View): Route {
  const { width: w, height: h } = view;
  const compact = w < COMPACT_WIDTH || w < h;
  const depth = h * DEPTH;

  const knots: Knot[] = [{ scroll: 0, x: 0, y: 0 }];
  let x = 0;
  let y = 0;
  let scroll = 0;
  const go = (dx: number, dy = 0, length = Math.hypot(dx, dy)) => {
    x += dx;
    y += dy;
    scroll += length;
    knots.push({ scroll, x, y });
  };
  const hold = (length: number) => go(0, 0, length);
  const stroll = () =>
    compact ? go(w * 0.04, 0, h * 0.4) : go(w * 0.14, 0, h * 0.45);
  const stop = () => ({ scroll, at: { x, y } });

  const hero = stop();
  go(w);
  const month = stop();
  stroll();
  go(w);
  const statement = stop();
  stroll();
  go(w * 0.75);
  go(w * 0.5, depth);
  const installments = stop();
  hold(h * 1.3);
  const burrow = { from: installments.scroll - w * 0.35, to: scroll };
  go(w * 0.5, -depth);
  const leap = {
    from: scroll - w * 0.1,
    to: scroll + h * 1.1,
    x: x + w * (compact ? 0.74 : 0.6),
    half: w * (compact ? 0.3 : 0.24),
  };
  hold(h * 1.05);
  go(w);
  const year = stop();
  stroll();
  go(w);
  const guide = stop();
  stroll();
  go(w * 1.2);
  const together = stop();
  const camp = x + w * (compact ? 0.58 : 0.5);
  hold(h * 0.6);
  const dawn = { from: scroll, to: scroll + h * 1.8 };
  hold(h * 1.8);
  const start = stop();
  hold(h * 0.2);

  const length = scroll;
  return {
    view,
    compact,
    length,
    ground: h * (compact ? GROUND.compact : GROUND.wide),
    walkerX: w * (compact ? 0.24 : 0.2),
    depth,
    stops: {
      hero,
      month,
      statement,
      installments,
      year,
      guide,
      together,
      start,
    },
    burrow,
    leap,
    camp,
    dawn,
    camera: glide(knots),
  };
}

export function stopAt(route: Route, scroll: number): StopKey {
  const reach = route.view.width * 0.5;
  const keys = Object.keys(route.stops) as StopKey[];
  return keys.reduce(
    (current, key) =>
      route.stops[key].scroll <= scroll + reach ? key : current,
    keys[0],
  );
}
