import { describe, expect, it } from 'vitest';
import { INSTALLMENTS, MONTH, YEAR } from '../texts';
import { walkerAt } from './figures';
import { planRoute, type StopKey, stopAt } from './route';
import { heightAt, shapeTerrain } from './terrain';

const VIEWS = [
  { width: 1440, height: 860 },
  { width: 1280, height: 600 },
  { width: 820, height: 1180 },
  { width: 390, height: 760 },
];

describe.each(VIEWS)('the journey at $width x $height', (view) => {
  const route = planRoute(view);

  it('goes sideways, under the sand and back up', () => {
    const { hero, month, installments, year, together } = route.stops;
    expect(month.at.x).toBeGreaterThan(hero.at.x);
    expect(installments.at.y).toBeGreaterThan(view.height);
    expect(year.at.y).toBe(0);
    expect(together.at.y).toBe(0);
  });

  it('puts the camera on each stop, in the order they are read', () => {
    const stops = Object.entries(route.stops);
    const scrolls = stops.map(([, { scroll }]) => scroll);
    expect(scrolls).toEqual([...scrolls].sort((a, b) => a - b));
    for (const [key, { scroll, at }] of stops) {
      expect(route.camera(scroll).x).toBeCloseTo(at.x);
      expect(route.camera(scroll).y).toBeCloseTo(at.y);
      expect(stopAt(route, scroll)).toBe(key as StopKey);
    }
  });

  it('never jumps between two steps of the scroll', () => {
    for (let scroll = 0; scroll < route.length; scroll += 10) {
      const [a, b] = [route.camera(scroll), route.camera(scroll + 10)];
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(25);
    }
  });

  it('never slams the brakes: the speed changes little by little', () => {
    const speed = (scroll: number) => {
      const [a, b] = [route.camera(scroll), route.camera(scroll + 10)];
      return Math.hypot(b.x - a.x, b.y - a.y) / 10;
    };
    for (let scroll = 0; scroll < route.length - 20; scroll += 10)
      expect(Math.abs(speed(scroll + 10) - speed(scroll))).toBeLessThan(0.25);
  });

  it('keeps walking past the month and the year', () => {
    for (const { scroll } of [route.stops.month, route.stops.year]) {
      const passed = route.camera(scroll + 50).x - route.camera(scroll - 50).x;
      expect(passed).toBeGreaterThan(5);
    }
  });

  it('walks the traveler forward until the fire', () => {
    let last = walkerAt(route, 0);
    for (let scroll = 0; scroll <= route.length; scroll += 10) {
      const now = walkerAt(route, scroll);
      expect(now).toBeGreaterThanOrEqual(last);
      last = now;
    }
    expect(last).toBeLessThan(route.camp);
  });

  it('gives the worm flat sand to leap over', () => {
    const { walk } = shapeTerrain(route);
    const { x, half } = route.leap;
    for (const at of [x - half, x, x + half])
      expect(heightAt(walk, at)).toBeCloseTo(route.ground);
  });
});

it('tells the same story in the month, the installments and the year', () => {
  const left = MONTH.lines.reduce((total, { cents }) => total + cents, 0);
  expect(YEAR.months.find(({ month }) => month === 'mar')?.cents).toBe(left);
  const notebook = MONTH.lines.find(({ name }) => name === INSTALLMENTS.title);
  expect(notebook).toMatchObject({
    cents: -INSTALLMENTS.cents,
    detail: `Parcela ${INSTALLMENTS.paid} de ${INSTALLMENTS.count}`,
  });
  const { cents: worst } = YEAR.months.find(
    ({ month }) => month === YEAR.worst,
  )!;
  expect(worst).toBe(Math.min(...YEAR.months.map(({ cents }) => cents)));
});
