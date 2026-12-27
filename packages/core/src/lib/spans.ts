import type { GoalFields } from '@dunari/contracts/ledger';
import type { YearMonth } from './month';

export type Span = Pick<GoalFields, 'startMonth' | 'endMonth'>;

export type Share = Span & Pick<GoalFields, 'percentBps'>;

export type ShareRoom = (endMonth: YearMonth | null) => number;

export const reaches = (span: Span, month: YearMonth): boolean =>
  span.endMonth === null || span.endMonth >= month;

export const spansOverlap = (a: Span, b: Span): boolean =>
  reaches(a, b.startMonth) && reaches(b, a.startMonth);

export function sharePeakBps(span: Span, others: Share[]): number {
  const live = others.filter(
    (other) => other.percentBps > 0 && spansOverlap(other, span),
  );
  const months = [
    span.startMonth,
    ...live.map((other) => other.startMonth),
  ].filter((month) => month >= span.startMonth);
  return Math.max(
    ...months.map((month) =>
      live
        .filter((other) => other.startMonth <= month && reaches(other, month))
        .reduce((total, other) => total + other.percentBps, 0),
    ),
  );
}
