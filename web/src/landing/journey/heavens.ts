import type { ThemeName } from '../../../../brand/theme';
import { remember } from './math';
import { glide, type Knot, type Route } from './route';

interface Orb {
  x: number;
  y: number;
  radius: number;
}

type Spot = [scroll: number, x: number, y: number];

const SUN_RADIUS = 0.15;
const MOON_RADIUS = 0.075;

const pathOf = (spots: Spot[]) =>
  glide(spots.map(([scroll, x, y]): Knot => ({ scroll, x, y })));

interface Heavens {
  sun(scroll: number): Orb | null;
  moon(scroll: number): Orb | null;
}

function nightSky({ stops, dawn }: Route): Heavens {
  const moon = pathOf([
    [stops.hero.scroll, 0.8, 0.5],
    [stops.month.scroll, 0.74, 0.52],
    [stops.year.scroll, 0.62, 0.56],
    [dawn.from, 0.5, 0.62],
  ]);
  return {
    sun: () => null,
    moon: (scroll) => ({ ...moon(scroll), radius: MOON_RADIUS }),
  };
}

function daySky({ compact, leap, dawn, stops, view }: Route): Heavens {
  const { hero, month, statement, year, together } = stops;
  const sunset = leap.to + view.width * 0.4;
  const day = pathOf([
    [hero.scroll, 0.8, compact ? 0.55 : 0.29],
    [month.scroll, compact ? 0.72 : 0.58, compact ? 0.57 : 0.37],
    [statement.scroll + view.width, 0.42, compact ? 0.58 : 0.45],
    [leap.from, 0.36, compact ? 0.6 : 0.56],
    [sunset, 0.3, 0.86],
  ]);
  const night = pathOf([
    [year.scroll, 0.9, 0.86],
    [together.scroll, compact ? 0.86 : 0.55, compact ? 0.62 : 0.5],
    [dawn.from, compact ? 0.84 : 0.47, compact ? 0.6 : 0.42],
  ]);
  return {
    sun: (scroll) =>
      scroll < sunset ? { ...day(scroll), radius: SUN_RADIUS } : null,
    moon: (scroll) =>
      scroll > year.scroll ? { ...night(scroll), radius: MOON_RADIUS } : null,
  };
}

const skies = remember((route: Route) => ({
  light: daySky(route),
  dark: nightSky(route),
}));

export const heavensOf = (route: Route, theme: ThemeName) =>
  skies(route)[theme];
