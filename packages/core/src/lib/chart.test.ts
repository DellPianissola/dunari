import {
  areaPath,
  barPercent,
  donutArcs,
  linePath,
  linePoints,
  MIN_BAR_PERCENT,
  pointAt,
} from './chart';

describe('linePoints', () => {
  it('spreads the values across the width and flips the y axis', () => {
    expect(linePoints([0, 50, 100], 120, 60, 10)).toEqual([
      { x: 10, y: 50 },
      { x: 60, y: 30 },
      { x: 110, y: 10 },
    ]);
  });

  it('draws a flat line in the middle when every value is the same', () => {
    expect(linePoints([7, 7], 100, 40, 0).map((point) => point.y)).toEqual([
      20, 20,
    ]);
  });

  it('puts a single value at the left edge, in the middle', () => {
    expect(linePoints([42], 100, 40, 8)).toEqual([{ x: 8, y: 20 }]);
  });

  it('has no point for an empty list', () => {
    expect(linePoints([], 100, 40, 8)).toEqual([]);
  });
});

describe('paths', () => {
  const points = [
    { x: 0, y: 10 },
    { x: 20, y: 5 },
  ];

  it('joins the points with line segments', () => {
    expect(linePath(points)).toBe('M0 10L20 5');
  });

  it('closes the area down to the base', () => {
    expect(areaPath(points, 30)).toBe('M0 10L20 5L20 30L0 30Z');
    expect(areaPath([], 30)).toBe('');
  });
});

describe('pointAt', () => {
  const points = [
    { x: 0, y: 10 },
    { x: 10, y: 30 },
  ];

  it('walks along the line between two points', () => {
    expect(pointAt(points, 1)).toEqual({ x: 10, y: 30 });
    expect(pointAt(points, 0.5)).toEqual({ x: 5, y: 20 });
  });

  it('has no point outside the line', () => {
    expect(pointAt(points, 2)).toBeUndefined();
    expect(pointAt([], 0)).toBeUndefined();
  });
});

describe('donutArcs', () => {
  it('gives each weight its share of the ring, one after the other', () => {
    expect(donutArcs([1, 3], 100)).toEqual([
      { length: 25, offset: 0 },
      { length: 75, offset: 25 },
    ]);
  });

  it('draws nothing without a total', () => {
    expect(donutArcs([0], 100)).toEqual([{ length: 0, offset: 0 }]);
  });
});

describe('barPercent', () => {
  it('measures the value against the peak', () => {
    expect(barPercent(50, 200)).toBe(25);
    expect(barPercent(10, 0)).toBe(0);
    expect(barPercent(-10, 100)).toBe(0);
    expect(barPercent(0, 100)).toBe(0);
  });

  it('keeps a small positive value visible', () => {
    expect(barPercent(1, 100000)).toBe(MIN_BAR_PERCENT);
    expect(barPercent(400, 100000)).toBe(MIN_BAR_PERCENT);
    expect(barPercent(3000, 100000)).toBe(3);
  });
});
