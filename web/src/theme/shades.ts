import type { MantineColorsTuple } from '@mantine/core';

// Index 6 stays the brand hex untouched: it is Mantine's default primaryShade.
const BRAND_INDEX = 6;

const TINT_REACH = 0.92;
const SHADE_REACH = 0.4;

type Rgb = [number, number, number];

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

function toRgb(hex: string): Rgb {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function toHex([r, g, b]: Rgb): string {
  const channel = (value: number) =>
    Math.round(value).toString(16).padStart(2, '0');
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  return [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ];
}

export function shadesOf(hex: string): MantineColorsTuple {
  const base = toRgb(hex);
  const tint = (step: number) =>
    toHex(mix(base, WHITE, (step / BRAND_INDEX) * TINT_REACH));
  const shade = (step: number) =>
    toHex(mix(base, BLACK, (step / (9 - BRAND_INDEX)) * SHADE_REACH));

  // Written as a literal ten-tuple rather than a mapped array so it satisfies
  // MantineColorsTuple on its own, without a cast asserting the length.
  return [
    tint(6),
    tint(5),
    tint(4),
    tint(3),
    tint(2),
    tint(1),
    toHex(base),
    shade(1),
    shade(2),
    shade(3),
  ];
}
