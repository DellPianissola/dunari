export const TURN = Math.PI * 2;

export type Heading = 1 | -1;

export const headingOf = (move: number): Heading => (move < 0 ? -1 : 1);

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

export function around<T extends { scroll: number }>(
  moments: T[],
  scroll: number,
): [from: T, to: T, t: number] {
  const next = moments.findIndex((moment) => moment.scroll > scroll);
  const last = moments[moments.length - 1];
  if (next < 0) return [last, last, 0];
  if (next === 0) return [moments[0], moments[0], 0];
  const [from, to] = [moments[next - 1], moments[next]];
  return [from, to, between(scroll, from.scroll, to.scroll)];
}

export function remember<K extends object, V>(
  build: (key: K) => V,
): (key: K) => V {
  const built = new WeakMap<K, V>();
  return (key) => {
    const value = built.get(key) ?? build(key);
    built.set(key, value);
    return value;
  };
}
