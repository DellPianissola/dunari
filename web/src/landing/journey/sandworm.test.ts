import { describe, expect, it } from 'vitest';
import type { Heading } from './math';
import { planRoute } from './route';
import { turnWorm, wormInSight } from './sandworm';

const VIEWS = [
  { width: 1280, height: 800 },
  { width: 390, height: 780 },
];

describe.each(VIEWS)('the worm at $width px', (view) => {
  const route = planRoute(view);
  const { installments, year } = route.stops;
  const leaping = (route.leap.from + route.leap.to) / 2;

  it('hides the worm before, between and after its two passages', () => {
    const { burrow, leap, length, stops } = route;
    expect(wormInSight(route, stops.installments.scroll)).toBe(true);
    expect(wormInSight(route, (leap.from + leap.to) / 2)).toBe(true);
    let passages = 0;
    for (let scroll = 0, before = false; scroll < length; scroll += 5) {
      const now = wormInSight(route, scroll);
      if (now && !before) passages += 1;
      before = now;
    }
    expect(passages).toBe(2);
    expect(wormInSight(route, stops.month.scroll)).toBe(false);
    expect(wormInSight(route, stops.year.scroll)).toBe(false);
    expect(burrow.to).toBeLessThan(leap.from);
  });

  it.each([
    ['under the sand', installments.scroll],
    ['in the leap', leaping],
  ])('backs up %s when the walker turns in front of it', (_, scroll) => {
    expect(turnWorm(route, scroll, 1, -1)).toBe(1);
    expect(turnWorm(route, scroll, -1, 1)).toBe(-1);
  });

  it('follows the walker while out of sight, as often as it turns', () => {
    const turns: Heading[] = [-1, 1, -1];
    let worm: Heading = 1;
    for (const facing of turns) {
      worm = turnWorm(route, year.scroll, worm, facing);
      expect(worm).toBe(facing);
    }
  });

  it('keeps the new heading when it comes back into sight', () => {
    const turned = turnWorm(route, year.scroll, 1, -1);
    expect(turnWorm(route, leaping, turned, -1)).toBe(-1);
    expect(turnWorm(route, leaping, turned, 1)).toBe(-1);
  });
});
