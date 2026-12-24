import { describe, expect, it } from 'vitest';
import { heavensOf } from './heavens';
import { lightAt } from './palette';
import { planRoute } from './route';

const VIEWS = [
  { width: 1280, height: 800 },
  { width: 390, height: 780 },
];

describe.each(VIEWS)('the passing of time at $width px', (view) => {
  const step = view.width / 64;
  const route = planRoute(view);
  const { hero, month, year, together } = route.stops;
  const scrolls = Array.from(
    { length: Math.floor(route.dawn.from / step) },
    (_, index) => index * step,
  );

  it.each(['light', 'dark'] as const)(
    'moves the sun and the moon without a jump in the %s theme',
    (theme) => {
      const { sun, moon } = heavensOf(route, theme);
      for (const orb of [sun, moon])
        for (const scroll of scrolls) {
          const [from, to] = [orb(scroll), orb(scroll + step)];
          if (!from || !to) continue;
          expect(Math.abs(to.x - from.x)).toBeLessThan(0.02);
          expect(Math.abs(to.y - from.y)).toBeLessThan(0.03);
        }
    },
  );

  it.each([
    ['sun', 'light'],
    ['moon', 'dark'],
  ] as const)('only ever lowers the %s of the %s theme', (orb, theme) => {
    const at = heavensOf(route, theme)[orb];
    const heights = scrolls.flatMap((scroll) => at(scroll)?.y ?? []);
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
  });

  it('sets the sun before the moon rises, both behind the dunes', () => {
    const { sun, moon } = heavensOf(route, 'light');
    const lastSun = scrolls.filter((scroll) => sun(scroll)).at(-1) ?? 0;
    const firstMoon = scrolls.find((scroll) => moon(scroll)) ?? 0;
    expect(lastSun).toBeLessThan(firstMoon);
    expect(sun(lastSun)?.y).toBeGreaterThan(0.75);
    expect(moon(firstMoon)?.y).toBeGreaterThan(0.75);
  });

  it('only ever gets darker, from day to night', () => {
    const nights = scrolls.map((at) => lightAt(route, at, 'light').night);
    expect(nights).toEqual([...nights].sort((a, b) => a - b));
    expect(lightAt(route, hero.scroll, 'light').night).toBe(0);
    expect(lightAt(route, together.scroll, 'light').night).toBe(1);
  });

  it('has already changed the light by each stop', () => {
    const skies = [hero, month, year, together].map(
      ({ scroll }) => lightAt(route, scroll, 'light').hour.skyBottom,
    );
    expect(new Set(skies).size).toBe(skies.length);
  });
});
