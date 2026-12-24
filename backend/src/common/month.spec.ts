import months from '../../../shared/months.json';
import { dateToMonth, isYearMonth, monthToDate, YEAR_RANGE } from './month';

describe('year range', () => {
  it('mirrors the shared limits', () => {
    expect(YEAR_RANGE).toEqual(months.year);
  });
});

describe('isYearMonth', () => {
  it('accepts the first and the last month of the range', () => {
    expect(isYearMonth(`${YEAR_RANGE.min}-01`)).toBe(true);
    expect(isYearMonth(`${YEAR_RANGE.max}-12`)).toBe(true);
  });

  it.each([
    '0000-01',
    `${YEAR_RANGE.min - 1}-12`,
    `${YEAR_RANGE.max + 1}-01`,
    '2026-13',
    '2026-00',
    '2026-1',
    '2026-12-01',
    'dezembro',
    202612,
    null,
  ])('refuses %p', (value) => {
    expect(isYearMonth(value)).toBe(false);
  });
});

describe('month and date', () => {
  it('round-trips without a time zone', () => {
    expect(dateToMonth(monthToDate('2026-12'))).toBe('2026-12');
    expect(monthToDate('2026-12').toISOString()).toBe(
      '2026-12-01T00:00:00.000Z',
    );
  });
});
