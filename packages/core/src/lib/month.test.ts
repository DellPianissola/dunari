import {
  addMonths,
  dayIn,
  inYear,
  monthLabel,
  monthOf,
  monthsBetween,
  monthsOfYear,
  shortDate,
  shortMonth,
} from './month';

describe('month', () => {
  it('crosses the year in both directions', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2026-03', 22)).toBe('2028-01');
    expect(monthsBetween('2026-11', '2027-02')).toBe(3);
    expect(monthsBetween('2027-02', '2026-11')).toBe(-3);
  });

  it('takes the same month to another year', () => {
    expect(inYear('2026-12', 2027)).toBe('2027-12');
    expect(inYear('2026-01', 2024)).toBe('2024-01');
    expect(inYear('2026-05', 2026)).toBe('2026-05');
  });

  it('reads the month of a local date', () => {
    expect(monthOf(new Date(2026, 11, 31, 23, 59))).toBe('2026-12');
    expect(monthOf(new Date(2027, 0, 1, 0, 0))).toBe('2027-01');
  });

  it('lists the twelve months of a year', () => {
    const months = monthsOfYear(2026);
    expect(months).toHaveLength(12);
    expect(months[0]).toBe('2026-01');
    expect(months[11]).toBe('2026-12');
  });

  it('names a month in Portuguese', () => {
    expect(monthLabel('2026-12')).toBe('Dezembro 2026');
    expect(shortMonth('2026-03')).toBe('MAR');
  });

  it('moves a day past the end to the last day', () => {
    expect(dayIn('2026-02', 31)).toBe(28);
    expect(dayIn('2028-02', 31)).toBe(29);
    expect(dayIn('2026-12', 31)).toBe(31);
    expect(shortDate('2026-02', 30)).toBe('28/02');
  });
});
