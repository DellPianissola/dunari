import { SCENES } from '../../../../brand/scene';
import { PALETTE, THEMES, type ThemeName } from '../../../../brand/theme';
import { around, mix, remember } from './math';
import type { Route } from './route';
import type { TravelerTones } from './traveler';
import type { WormTones } from './worm';

const channels = (hex: string) =>
  [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));

export function blend(from: string, to: string, t: number): string {
  if (t <= 0) return from;
  if (t >= 1) return to;
  const target = channels(to);
  return `#${channels(from)
    .map((value, index) =>
      Math.round(mix(value, target[index], t))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

const { light, dark } = SCENES;

const NIGHT = {
  skyTop: dark.skyTop,
  skyMiddle: blend(dark.skyTop, dark.skyBottom, 0.5),
  skyBottom: dark.skyBottom,
  sun: dark.sun,
  moon: dark.moon,
  far: dark.duneFar,
  middle: dark.duneMid,
  lit: dark.duneLit,
  shade: dark.duneShade,
  near: dark.duneNear,
  nearShade: dark.duneNearShade,
};

const CAMPFIRE = {
  ...NIGHT,
  lit: dark.duneNear,
  shade: dark.duneNearShade,
};

type Hour = typeof NIGHT;

const DAY: Hour = {
  skyTop: light.skyTop,
  skyMiddle: blend(light.skyTop, light.skyBottom, 0.4),
  skyBottom: light.skyBottom,
  sun: light.sun,
  moon: light.moon,
  far: light.duneFar,
  middle: light.duneMid,
  lit: light.duneLit,
  shade: light.duneShade,
  near: light.duneNear,
  nearShade: light.duneNearShade,
};

const DUSK: Hour = {
  skyTop: dark.skyBottom,
  skyMiddle: dark.duneShade,
  skyBottom: light.sun,
  sun: light.moon,
  moon: dark.moon,
  far: light.duneShade,
  middle: dark.duneShade,
  lit: dark.skyBottom,
  shade: dark.skyTop,
  near: dark.duneNear,
  nearShade: dark.duneNearShade,
};

const GOLDEN: Hour = {
  skyTop: blend(light.skyTop, light.sun, 0.3),
  skyMiddle: blend(light.skyBottom, light.sun, 0.25),
  skyBottom: blend(light.skyBottom, light.sun, 0.5),
  sun: light.sun,
  moon: light.moon,
  far: blend(light.duneFar, light.duneShade, 0.45),
  middle: blend(light.duneMid, light.duneShade, 0.65),
  lit: blend(light.duneLit, light.duneShade, 0.45),
  shade: blend(light.duneShade, dark.duneShade, 0.45),
  near: light.duneNear,
  nearShade: light.duneNearShade,
};

const blendHours = (from: Hour, to: Hour, t: number) =>
  Object.fromEntries(
    (Object.keys(from) as (keyof Hour)[]).map((tone) => [
      tone,
      blend(from[tone], to[tone], t),
    ]),
  ) as Hour;

const TWILIGHT = blendHours(DUSK, CAMPFIRE, 0.5);

export interface Light {
  hour: Hour;
  night: number;
  dusk: number;
}

interface Moment extends Light {
  scroll: number;
}

const MORNING = blendHours(DAY, GOLDEN, 0.25);

const momentsOf = remember(
  ({ stops, leap, view }: Route): Record<ThemeName, Moment[]> => {
    const { hero, month, year, together } = stops;
    const camp = { scroll: together.scroll, hour: CAMPFIRE, night: 1, dusk: 0 };
    return {
      dark: [{ scroll: hero.scroll, hour: NIGHT, night: 1, dusk: 0 }, camp],
      light: [
        { scroll: hero.scroll, hour: DAY, night: 0, dusk: 0 },
        { scroll: month.scroll, hour: MORNING, night: 0, dusk: 0 },
        {
          scroll: month.scroll + view.width * 0.7,
          hour: GOLDEN,
          night: 0,
          dusk: 0.3,
        },
        { scroll: leap.from, hour: DUSK, night: 0, dusk: 1 },
        { scroll: year.scroll, hour: TWILIGHT, night: 0.45, dusk: 0.55 },
        camp,
      ],
    };
  },
);

export function lightAt(route: Route, scroll: number, theme: ThemeName): Light {
  const [from, to, t] = around(momentsOf(route)[theme], scroll);
  return {
    hour: blendHours(from.hour, to.hour, t),
    night: mix(from.night, to.night, t),
    dusk: mix(from.dusk, to.dusk, t),
  };
}

export const SOIL = [
  light.duneShade,
  dark.duneShade,
  dark.duneMid,
  light.duneNear,
  dark.duneNear,
];
export const GLOW = light.sun;
export const PAPER = PALETTE.ivory;
export const SAND = PALETTE.sand;
export const DEEP = PALETTE.petrol;
export const pageColor = (theme: ThemeName) => THEMES[theme].background;
export const markDeep = (theme: ThemeName) => SCENES[theme].markDeep;

const dayTones: TravelerTones = {
  robe: PALETTE.teal,
  shade: blend(PALETTE.teal, PALETTE.petrol, 0.5),
  trim: blend(PALETTE.copper, PALETTE.sand, 0.55),
  scarf: THEMES.light.accent,
  scarfShade: dark.duneShade,
  face: light.duneNearShade,
  eyes: PALETTE.ivory,
  leg: light.duneNear,
};
const nightTones: TravelerTones = {
  ...dayTones,
  robe: blend(PALETTE.teal, PALETTE.sand, 0.2),
  shade: blend(PALETTE.teal, PALETTE.petrol, 0.25),
  trim: PALETTE.sand,
  scarf: light.sun,
  leg: blend(PALETTE.teal, PALETTE.petrol, 0.4),
};

const duskTones: TravelerTones = {
  ...dayTones,
  trim: PALETTE.sand,
  scarf: PALETTE.sand,
  scarfShade: blend(PALETTE.sand, PALETTE.petrol, 0.3),
};

export function travelerTones({
  night,
  dusk,
}: Pick<Light, 'night' | 'dusk'>): TravelerTones {
  const tones = { ...dayTones };
  for (const tone of Object.keys(tones) as (keyof TravelerTones)[])
    tones[tone] = blend(
      blend(dayTones[tone], nightTones[tone], night),
      duskTones[tone],
      dusk,
    );
  return tones;
}

export const companionTones: TravelerTones = {
  ...nightTones,
  robe: THEMES.light.negative,
  shade: blend(THEMES.light.negative, PALETTE.petrol, 0.4),
};

const hide = blend(PALETTE.sand, PALETTE.copper, 0.45);
export const WORM: WormTones = {
  hide,
  light: blend(hide, PALETTE.ivory, 0.42),
  shade: blend(hide, PALETTE.petrol, 0.4),
  groove: blend(hide, PALETTE.petrol, 0.66),
  lip: blend(hide, PALETTE.ivory, 0.42),
  throat: blend(light.duneShade, PALETTE.petrol, 0.5),
  gullet: light.duneNearShade,
  tooth: PALETTE.ivory,
};
