export const YEAR_RANGE = { min: 2000, max: 2199 } as const;

const YEAR_MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isYearMonth(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const year = Number(YEAR_MONTH.exec(value)?.[1]);
  return year >= YEAR_RANGE.min && year <= YEAR_RANGE.max;
}

export function monthToDate(month: string): Date {
  return new Date(`${month}-01T00:00:00.000Z`);
}

export function dateToMonth(date: Date): string {
  return date.toISOString().slice(0, 7);
}
