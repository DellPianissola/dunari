import {
  formatAmount,
  formatCents,
  parseCents,
  parseSignedCents,
  percents,
  typedAmount,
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

describe('typedAmount', () => {
  it('fills the amount from the cents as each digit is typed', () => {
    expect(typedAmount('1', '')).toBe('0,01');
    expect(typedAmount('0,012', '0,01')).toBe('0,12');
    expect(typedAmount('0,123', '0,12')).toBe('1,23');
    expect(typedAmount('1.234,567', '1.234,56')).toBe('12.345,67');
    expect(typedAmount('5', '1.234,56')).toBe('0,05');
  });

  it('takes the last digit back when one is erased', () => {
    expect(typedAmount('12,3', '12,34')).toBe('1,23');
    expect(typedAmount('0,0', '0,01')).toBe('');
    expect(typedAmount('', '5')).toBe('');
  });

  it('reads what was pasted as the amount it says', () => {
    expect(typedAmount('89,9', '')).toBe('89,90');
    expect(typedAmount('1500', '')).toBe('1.500,00');
    expect(typedAmount('R$ 1.234,5', '12,34')).toBe('1.234,50');
    expect(typedAmount('0', '12,34')).toBe('');
    expect(typedAmount('12,34abc', '12,34')).toBe('12,34');
  });

  it('stops at the largest amount the ledger takes', () => {
    expect(typedAmount('9.999.999,999', '9.999.999,99')).toBe('9.999.999,99');
  });

  it('takes a minus only where a negative amount is allowed', () => {
    expect(typedAmount('-', '')).toBe('');
    expect(typedAmount('-', '', true)).toBe('-');
    expect(typedAmount('-5', '-', true)).toBe('-0,05');
    expect(typedAmount('-0,0', '-0,05', true)).toBe('-');
    expect(typedAmount('−1.200', '', true)).toBe('-1.200,00');
  });

  it('drops the minus when it is typed again', () => {
    expect(typedAmount('-12,34-', '-12,34', true)).toBe('12,34');
    expect(typedAmount('12,34-', '12,34', true)).toBe('-12,34');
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
