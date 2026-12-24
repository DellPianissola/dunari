export interface Point {
  x: number;
  y: number;
}

export interface Arc {
  length: number;
  offset: number;
}

export const MIN_BAR_PERCENT = 2;

export function linePoints(
  values: number[],
  width: number,
  height: number,
  inset: number,
): Point[] {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const step =
    values.length > 1 ? (width - inset * 2) / (values.length - 1) : 0;
  return values.map((value, index) => ({
    x: inset + step * index,
    y:
      span === 0
        ? height / 2
        : inset + (1 - (value - min) / span) * (height - inset * 2),
  }));
}

export function pointAt(points: Point[], position: number): Point | undefined {
  const from = points[Math.floor(position)];
  const to = points[Math.ceil(position)];
  if (!from || !to) return undefined;
  const share = position - Math.floor(position);
  return {
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
  };
}

export function linePath(points: Point[]): string {
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`)
    .join('');
}

export function areaPath(points: Point[], height: number): string {
  if (points.length === 0) return '';
  const first = points[0];
  const last = points[points.length - 1];
  return `${linePath(points)}L${last.x} ${height}L${first.x} ${height}Z`;
}

export function donutArcs(weights: number[], circumference: number): Arc[] {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let offset = 0;
  return weights.map((weight) => {
    const length = total > 0 ? (weight / total) * circumference : 0;
    const arc = { length, offset };
    offset += length;
    return arc;
  });
}

export function barPercent(value: number, peak: number): number {
  if (peak <= 0 || value <= 0) return 0;
  return Math.max(MIN_BAR_PERCENT, Math.round((value / peak) * 100));
}
