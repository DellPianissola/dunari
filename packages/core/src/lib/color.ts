import type { CustomColor } from './categories';

export interface Hsv {
  hue: number;
  saturation: number;
  value: number;
}

const CHANNEL_MAX = 255;
const HUE_SECTORS = 6;

export const HUE_MAX = 360;

const clamped = (share: number): number => Math.min(Math.max(share, 0), 1);

export function hsvOf(hex: CustomColor): Hsv {
  const rgb = [1, 3, 5].map(
    (at) => parseInt(hex.slice(at, at + 2), 16) / CHANNEL_MAX,
  );
  const [red, green, blue] = rgb;
  const value = Math.max(...rgb);
  const spread = value - Math.min(...rgb);
  let sector = 0;
  if (spread > 0) {
    if (value === red) sector = (green - blue) / spread + HUE_SECTORS;
    else if (value === green) sector = (blue - red) / spread + 2;
    else sector = (red - green) / spread + 4;
  }
  return {
    hue: ((sector % HUE_SECTORS) * HUE_MAX) / HUE_SECTORS,
    saturation: value === 0 ? 0 : spread / value,
    value,
  };
}

export function hexOf({ hue, saturation, value }: Hsv): CustomColor {
  const strength = clamped(value);
  const channel = (offset: number) => {
    const at = (offset + (hue * HUE_SECTORS) / HUE_MAX) % HUE_SECTORS;
    const dip = clamped(Math.min(at, 4 - at));
    const share = strength * (1 - clamped(saturation) * dip);
    return Math.round(share * CHANNEL_MAX)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${[5, 3, 1].map(channel).join('').toUpperCase()}`;
}
