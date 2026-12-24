import { hexOf, hsvOf } from './color';

describe('colour of the picker', () => {
  it.each([
    ['#FF0000', 0, 1, 1],
    ['#00FF00', 120, 1, 1],
    ['#0000FF', 240, 1, 1],
    ['#FF00FF', 300, 1, 1],
    ['#FFFFFF', 0, 0, 1],
    ['#000000', 0, 0, 0],
  ] as const)('splits %s and puts it back', (hex, hue, saturation, value) => {
    expect(hsvOf(hex)).toEqual({ hue, saturation, value });
    expect(hexOf({ hue, saturation, value })).toBe(hex);
  });

  it.each(['#D4813A', '#21666C', '#7A4B93', '#010203'] as const)(
    'loses nothing of %s on the way',
    (hex) => {
      expect(hexOf(hsvOf(hex))).toBe(hex);
    },
  );

  it('keeps the colour in range when the finger leaves the area', () => {
    expect(hexOf({ hue: 360, saturation: 1.4, value: 2 })).toBe('#FF0000');
    expect(hexOf({ hue: 0, saturation: -1, value: -1 })).toBe('#000000');
  });
});
