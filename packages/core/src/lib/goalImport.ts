import type {
  ContributionView,
  Draft,
  GoalView,
} from '@dunari/contracts/ledger';
import { fieldsOf } from './entryForms';
import { goalActiveIn } from './goals';
import { addMonths, type YearMonth } from './month';
import type { PlannedGoal } from './sheetPlan';
import { plainText } from './text';

export interface ImportedGoal extends PlannedGoal {
  id: string;
}

interface Span {
  startMonth: YearMonth;
  endMonth: YearMonth | null;
}

const covers = ({ startMonth, endMonth }: Span, month: YearMonth): boolean =>
  month >= startMonth && (endMonth === null || month <= endMonth);

function without(span: Span, taken: Span): Span[] {
  const apart =
    (span.endMonth !== null && span.endMonth < taken.startMonth) ||
    (taken.endMonth !== null && taken.endMonth < span.startMonth);
  if (apart) return [span];
  const left: Span[] = [];
  if (span.startMonth < taken.startMonth) {
    left.push({
      startMonth: span.startMonth,
      endMonth: addMonths(taken.startMonth, -1),
    });
  }
  if (
    taken.endMonth !== null &&
    (span.endMonth === null || span.endMonth > taken.endMonth)
  ) {
    left.push({
      startMonth: addMonths(taken.endMonth, 1),
      endMonth: span.endMonth,
    });
  }
  return left;
}

const sameGoal = (old: GoalView, goal: ImportedGoal): boolean =>
  plainText(old.name) === plainText(goal.fields.name);

function replacedGoals(
  imported: ImportedGoal[],
  existing: GoalView[],
): GoalView[] {
  const replaced: GoalView[] = [];
  for (const goal of imported) {
    const { startMonth } = goal.fields;
    const active = (old: GoalView) =>
      sameGoal(old, goal) && goalActiveIn(old, startMonth);
    if (replaced.some(active)) continue;
    const old = existing.find(active);
    if (old) replaced.push(old);
  }
  return replaced;
}

function replaceDrafts(
  old: GoalView,
  imported: ImportedGoal[],
  contributions: ContributionView[],
  newId: () => string,
): Draft[] {
  const [first, ...later] = imported.reduce<Span[]>(
    (spans, goal) => spans.flatMap((span) => without(span, goal.fields)),
    [{ startMonth: old.startMonth, endMonth: old.endMonth }],
  );
  const resumed = later.map((span) => ({
    id: newId(),
    fields: { ...fieldsOf(old), ...span },
  }));
  const moved = contributions
    .filter(({ goalId }) => goalId === old.id)
    .flatMap(({ id, month, amountCents }): Draft[] => {
      if (first && covers(first, month)) return [];
      const target = [...imported, ...resumed].find(({ fields }) =>
        covers(fields, month),
      );
      const inSheet = imported.some(
        (goal) => goal === target && goal.done.some((d) => d.month === month),
      );
      if (!target || inSheet) return [{ type: 'contribution.delete', id }];
      return [
        {
          type: 'contribution.put',
          id,
          data: { goalId: target.id, month, amountCents },
        },
      ];
    });
  return [
    ...resumed.map(({ id, fields }): Draft => ({
      type: 'goal.put',
      id,
      data: fields,
    })),
    ...moved,
    first
      ? { type: 'goal.put', id: old.id, data: { ...fieldsOf(old), ...first } }
      : { type: 'goal.delete', id: old.id },
  ];
}

export function importedGoalDrafts(
  imported: ImportedGoal[],
  existing: GoalView[],
  contributions: ContributionView[],
  newId: () => string,
): Draft[] {
  return [
    ...imported.map(({ id, fields }): Draft => ({
      type: 'goal.put',
      id,
      data: fields,
    })),
    ...replacedGoals(imported, existing).flatMap((old) =>
      replaceDrafts(
        old,
        imported.filter((goal) => sameGoal(old, goal)),
        contributions,
        newId,
      ),
    ),
    ...imported.flatMap(({ id, done }) =>
      done.map((item): Draft => ({
        type: 'contribution.put',
        id: newId(),
        data: { goalId: id, ...item },
      })),
    ),
  ];
}
