import { clamp, mix, scatter, smooth } from './math';
import type { Point, Route } from './route';

export interface Ridge {
  points: Point[];
  crests: number[];
}

export function heightAt({ points }: Ridge, x: number): number {
  let low = 0;
  let high = points.length - 1;
  if (x <= points[low].x) return points[low].y;
  if (x >= points[high].x) return points[high].y;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (points[middle].x <= x) low = middle;
    else high = middle;
  }
  const [a, b] = [points[low], points[high]];
  return mix(a.y, b.y, smooth(clamp((x - a.x) / (b.x - a.x))));
}

function ridge(points: Point[]): Ridge {
  const crests = points.flatMap((point, index) =>
    index > 0 &&
    index < points.length - 1 &&
    point.y < points[index - 1].y &&
    point.y < points[index + 1].y
      ? [index]
      : [],
  );
  return { points, crests };
}

function hills(
  from: number,
  to: number,
  gap: number,
  base: number,
  swell: number,
  salt: number,
): Point[] {
  const points: Point[] = [];
  let x = from;
  for (let index = 0; x < to; index += 1) {
    const lift = index % 2 ? 0.62 + scatter(index, salt) * 0.38 : 0;
    const dip = index % 2 ? 0 : scatter(index, salt + 1) * 0.22;
    points.push({ x, y: base - swell * (lift - dip) });
    x += gap * (0.75 + scatter(index, salt + 2) * 0.5);
  }
  return points;
}

export interface Terrain {
  far: Ridge;
  middle: Ridge;
  walk: Ridge;
  near: Ridge;
}

export function shapeTerrain(route: Route): Terrain {
  const { ground, view, camp, leap, stops } = route;
  const { width: w, height: h } = view;
  const end = camp + w * 2;
  const unit = Math.max(w, 620);
  const walk = [
    ...hills(-w, leap.x - leap.half * 1.7, unit * 0.36, ground, h * 0.075, 3),
    { x: leap.x - leap.half * 1.3, y: ground },
    { x: leap.x + leap.half * 1.4, y: ground },
    ...hills(
      leap.x + leap.half * 2.2,
      camp - w * 0.7,
      unit * 0.36,
      ground,
      h * 0.075,
      4,
    ),
    { x: camp - w * 0.45, y: ground - h * 0.03 },
    { x: camp - w * 0.2, y: ground },
    { x: camp + w * 0.35, y: ground },
    { x: camp + w * 0.7, y: ground - h * 0.06 },
    { x: end, y: ground },
  ];
  const dive = stops.statement.at.x + w * 0.3;
  const near = hills(-w, end * 1.4, unit * 0.62, h * 1.01, h * 0.12, 11).map(
    (point) => ({
      x: point.x,
      y: point.y + h * 0.4 * smooth(clamp((point.x - dive) / w)),
    }),
  );

  return {
    far: ridge(hills(-w, end, unit * 0.36, h * 0.66, h * 0.1, 5)),
    middle: ridge(hills(-w, end, unit * 0.3, h * 0.74, h * 0.1, 8)),
    walk: ridge(walk),
    near: ridge(near),
  };
}
