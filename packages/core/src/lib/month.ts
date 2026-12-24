export type YearMonth = string;

export const YEAR_RANGE = { min: 2000, max: 2199 } as const;

export const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const index = (month: YearMonth): number =>
  Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;

const fromIndex = (value: number): YearMonth =>
  `${String(Math.floor(value / 12)).padStart(4, '0')}-${String((value % 12) + 1).padStart(2, '0')}`;

export const yearOf = (month: YearMonth): number => Number(month.slice(0, 4));
export const monthNumber = (month: YearMonth): number =>
  Number(month.slice(5, 7));

export function monthOf(date: Date): YearMonth {
  return fromIndex(date.getFullYear() * 12 + date.getMonth());
}

export function addMonths(month: YearMonth, count: number): YearMonth {
  return fromIndex(index(month) + count);
}

export function inYear(month: YearMonth, year: number): YearMonth {
  return addMonths(month, (year - yearOf(month)) * 12);
}

export function monthsBetween(from: YearMonth, to: YearMonth): number {
  return index(to) - index(from);
}

export function monthsOfYear(year: number): YearMonth[] {
  return Array.from({ length: 12 }, (_, month) => fromIndex(year * 12 + month));
}

export function monthName(month: YearMonth): string {
  return MONTH_NAMES[monthNumber(month) - 1];
}

export function monthLabel(month: YearMonth): string {
  return `${monthName(month)} ${yearOf(month)}`;
}

export function shortMonth(month: YearMonth): string {
  return monthName(month).slice(0, 3).toUpperCase();
}

export function lastDay(month: YearMonth): number {
  return new Date(yearOf(month), monthNumber(month), 0).getDate();
}

export function dayIn(month: YearMonth, day: number): number {
  return Math.min(day, lastDay(month));
}

export function shortDate(month: YearMonth, day: number): string {
  return `${String(dayIn(month, day)).padStart(2, '0')}/${month.slice(5, 7)}`;
}
