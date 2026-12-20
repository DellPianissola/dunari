import type { YearRow } from './ledger';
import { nextYearSort, sortedYearRows, YEAR_ORDER } from './yearSort';

function row(month: string, patch: Partial<YearRow> = {}): YearRow {
  return {
    month: month as YearRow['month'],
    incomeCents: 0,
    expenseCents: 0,
    balanceCents: 0,
    accumulatedCents: 0,
    ...patch,
  };
}

const ROWS = [
  row('2026-01', { incomeCents: 300, expenseCents: 100, balanceCents: 200 }),
  row('2026-02', { incomeCents: 100, expenseCents: 400, balanceCents: -300 }),
  row('2026-03', { incomeCents: 300, expenseCents: 50, balanceCents: 250 }),
];

const months = (rows: YearRow[]) => rows.map(({ month }) => month);

describe('sortedYearRows', () => {
  it('keeps the calendar order by default', () => {
    expect(months(sortedYearRows(ROWS, YEAR_ORDER))).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
    ]);
  });

  it('sorts by a money column in both directions', () => {
    expect(
      months(
        sortedYearRows(ROWS, { column: 'expenseCents', descending: true }),
      ),
    ).toEqual(['2026-02', '2026-01', '2026-03']);
    expect(
      months(
        sortedYearRows(ROWS, { column: 'balanceCents', descending: false }),
      ),
    ).toEqual(['2026-02', '2026-01', '2026-03']);
  });

  it('breaks a tie by the calendar, whatever the direction', () => {
    expect(
      months(sortedYearRows(ROWS, { column: 'incomeCents', descending: true })),
    ).toEqual(['2026-01', '2026-03', '2026-02']);
    expect(
      months(
        sortedYearRows(ROWS, { column: 'incomeCents', descending: false }),
      ),
    ).toEqual(['2026-02', '2026-01', '2026-03']);
  });

  it('reverses the calendar', () => {
    expect(
      months(sortedYearRows(ROWS, { column: 'month', descending: true })),
    ).toEqual(['2026-03', '2026-02', '2026-01']);
  });

  it('leaves the rows it was given untouched', () => {
    sortedYearRows(ROWS, { column: 'expenseCents', descending: true });

    expect(months(ROWS)).toEqual(['2026-01', '2026-02', '2026-03']);
  });
});

describe('nextYearSort', () => {
  it('starts a money column from the biggest', () => {
    expect(nextYearSort(YEAR_ORDER, 'expenseCents')).toEqual({
      column: 'expenseCents',
      descending: true,
    });
  });

  it('flips the direction of the column already sorted', () => {
    expect(
      nextYearSort(
        { column: 'expenseCents', descending: true },
        'expenseCents',
      ),
    ).toEqual({ column: 'expenseCents', descending: false });
    expect(nextYearSort(YEAR_ORDER, 'month')).toEqual({
      column: 'month',
      descending: true,
    });
  });

  it('goes back to the calendar from January', () => {
    expect(
      nextYearSort({ column: 'expenseCents', descending: true }, 'month'),
    ).toEqual(YEAR_ORDER);
  });
});
