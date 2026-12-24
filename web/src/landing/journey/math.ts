export const TURN = Math.PI * 2;

export const clamp = (value: number, low = 0, high = 1) =>
  Math.min(high, Math.max(low, value));

export const mix = (from: number, to: number, t: number) =>
  from + (to - from) * t;

export const smooth = (t: number) => t * t * (3 - 2 * t);

export const between = (value: number, from: number, to: number) =>
  clamp((value - from) / (to - from));

export const scatter = (index: number, salt = 0) => {
  const wave = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return wave - Math.floor(wave);
};
