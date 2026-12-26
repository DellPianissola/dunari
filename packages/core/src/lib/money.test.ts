import {
  formatAmount,
  formatCents,
  parseCents,
  parseSignedCents,
  percents,
} from './money';

describe('parseCents', () => {
  it.each([
    ['12,50', 1250],
    ['1.297,20', 129720],
    ['R$ 1.297,20', 129720],
    ['1297,2', 129720],
    ['1297.20', 129720],
    ['40', 4000],
    ['1.000', 100000],
    ['1.000.000,00', 100000000],
    ['0,01', 1],
  ])('reads %s', (text, cents) => {
    expect(parseCents(text)).toBe(cents);
  });

  it.each([
    '',
    '0',
    '0,00',
    'abc',
    '12,505',
    '1,2,3',
    '-5',
    '99999999,99',
    '1.00.0,00',
  ])('refuses %p', (text) => {
    expect(parseCents(text)).toBeNull();
  });

  it('never goes through floating point', () => {
    expect(parseCents('0,29')).toBe(29);
    expect(parseCents('1,15')).toBe(115);
    expect(parseCents('8,70')).toBe(870);
  });
});

describe('parseSignedCents', () => {
  it.each([
    ['12,50', 1250],
    ['-12,50', -1250],
    ['−1.000', -100000],
    [' - R$ 3,00', -300],
    ['0', 0],
    ['-0,00', 0],
  ])('reads %s', (text, cents) => {
    expect(parseSignedCents(text)).toBe(cents);
  });

  it.each(['', '-', '--5', '5-', 'abc', '-99999999,99'])(
    'refuses %p',
    (text) => {
      expect(parseSignedCents(text)).toBeNull();
    },
  );
});

describe('formatCents', () => {
  it.each([
    [0, 'R$\u00a00,00'],
    [5, 'R$\u00a00,05'],
    [1250, 'R$\u00a012,50'],
    [4285000, 'R$\u00a042.850,00'],
    [100000000, 'R$\u00a01.000.000,00'],
    [-108400, '-R$\u00a01.084,00'],
  ])('writes %i', (cents, text) => {
    expect(formatCents(cents)).toBe(text);
  });
});

describe('formatAmount', () => {
  it('writes what a money field can read back', () => {
    expect(formatAmount(129720)).toBe('1.297,20');
    expect(parseCents(formatAmount(129720))).toBe(129720);
  });
});

describe('percents', () => {
  it('is zero when there is no whole', () => {
    expect(percents([])).toEqual([]);
    expect(percents([0, 0])).toEqual([0, 0]);
  });

  it.each([
    [
      [1, 1, 1],
      [34, 33, 33],
    ],
    [
      [7000, 3000],
      [70, 30],
    ],
    [
      [1, 1, 1, 1, 1, 1],
      [17, 17, 17, 17, 16, 16],
    ],
    [
      [999, 1],
      [100, 0],
    ],
    [
      [2, 1, 0],
      [67, 33, 0],
    ],
    [[5], [100]],
  ])('splits %j so the set sums to 100', (parts, expected) => {
    const result = percents(parts);
    expect(result).toEqual(expected);
    expect(result.reduce((total, share) => total + share, 0)).toBe(100);
  });
});
