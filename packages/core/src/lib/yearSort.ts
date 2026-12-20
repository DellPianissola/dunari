import type { YearRow } from './ledger';

export type YearColumn = keyof YearRow;

export interface YearSort {
  column: YearColumn;
  descending: boolean;
}

export const YEAR_ORDER: YearSort = { column: 'month', descending: false };

function compare(a: YearRow, b: YearRow, column: YearColumn): number {
  if (a[column] === b[column]) return 0;
  return a[column] < b[column] ? -1 : 1;
}

export function sortedYearRows(rows: YearRow[], sort: YearSort): YearRow[] {
  const direction = sort.descending ? -1 : 1;
  return [...rows].sort(
    (a, b) => direction * compare(a, b, sort.column) || compare(a, b, 'month'),
  );
}

export function nextYearSort(sort: YearSort, column: YearColumn): YearSort {
  if (sort.column === column) return { column, descending: !sort.descending };
  return { column, descending: column !== 'month' };
}
