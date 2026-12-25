import type {
  ContributionView,
  Draft,
  GoalFields,
  GoalView,
} from '@dunari/contracts/ledger';
import { fieldsOf } from './entryForms';
import { addMonths, type YearMonth } from './month';

const fromMonthOn = (
  contributions: ContributionView[],
  goalId: string,
  month: YearMonth,
): ContributionView[] =>
  contributions.filter(
    (item) => !item.deleted && item.goalId === goalId && item.month >= month,
  );

const removed = (items: ContributionView[]): Draft[] =>
  items.map(({ id }) => ({ type: 'contribution.delete', id }));

interface Edit {
  month: YearMonth;
  today: YearMonth;
  contributions: ContributionView[];
  newId: () => string;
}

const reaches = (goal: GoalFields, month: YearMonth): boolean =>
  goal.endMonth === null || goal.endMonth >= month;

const hasTail = (goal: GoalView, { month, today }: Edit): boolean =>
  month < today && reaches(goal, addMonths(month, 1));

function tailDrafts(goal: GoalView, name: string, edit: Edit): Draft[] {
  const startMonth = addMonths(edit.month, 1);
  const id = edit.newId();
  return [
    { type: 'goal.put', id, data: { ...fieldsOf(goal), name, startMonth } },
    ...handOver(fromMonthOn(edit.contributions, goal.id, startMonth), id),
  ];
}

const handOver = (items: ContributionView[], goalId: string): Draft[] =>
  items.map(({ id, month, amountCents }) => ({
    type: 'contribution.put',
    id,
    data: { goalId, month, amountCents },
  }));

export function goalSaveDrafts(
  original: GoalView | null,
  fields: GoalFields,
  edit: Edit,
): Draft[] {
  const { month, contributions, newId } = edit;
  if (!original) return [{ type: 'goal.put', id: newId(), data: fields }];
  const splits =
    (fields.fixedCents !== original.fixedCents ||
      fields.percentBps !== original.percentBps) &&
    reaches(original, month);
  const tail = splits && hasTail(original, edit);
  const data = tail ? { ...fields, endMonth: month } : fields;
  const mine = fromMonthOn(contributions, original.id, month).filter(
    (item) => !tail || item.month === month,
  );
  const kept = mine.filter((item) => reaches(data, item.month));
  const dropped = removed(mine.filter((item) => !reaches(data, item.month)));
  const rest = tail ? tailDrafts(original, fields.name, edit) : [];

  if (!splits || month <= original.startMonth) {
    return [...dropped, { type: 'goal.put', id: original.id, data }, ...rest];
  }
  const id = newId();
  return [
    ...dropped,
    {
      type: 'goal.put',
      id: original.id,
      data: {
        ...fieldsOf(original),
        name: fields.name,
        endMonth: addMonths(month, -1),
      },
    },
    { type: 'goal.put', id, data: { ...data, startMonth: month } },
    ...handOver(kept, id),
    ...rest,
  ];
}

export function goalEndDrafts(goal: GoalView, edit: Edit): Draft[] {
  const { month, contributions } = edit;
  const started = month > goal.startMonth;
  const tail = hasTail(goal, edit);
  const dropped = removed(
    fromMonthOn(contributions, goal.id, month).filter(
      (item) => !tail || item.month === month,
    ),
  );
  if (!started && !tail) {
    return [
      ...removed(fromMonthOn(contributions, goal.id, goal.startMonth)),
      { type: 'goal.delete', id: goal.id },
    ];
  }
  if (!started) {
    return [
      ...dropped,
      {
        type: 'goal.put',
        id: goal.id,
        data: { ...fieldsOf(goal), startMonth: addMonths(month, 1) },
      },
    ];
  }
  return [
    ...dropped,
    {
      type: 'goal.put',
      id: goal.id,
      data: { ...fieldsOf(goal), endMonth: addMonths(month, -1) },
    },
    ...(tail ? tailDrafts(goal, goal.name, edit) : []),
  ];
}

export function goalDoneDrafts(
  goalId: string,
  contributions: ContributionView[],
  month: YearMonth,
  amountCents: number,
  newId: () => string,
): Draft[] {
  const mine = contributions.filter(
    (item) => !item.deleted && item.goalId === goalId && item.month === month,
  );
  if (amountCents <= 0) return removed(mine);
  const [kept, ...extra] = mine;
  return [
    ...removed(extra),
    {
      type: 'contribution.put',
      id: kept?.id ?? newId(),
      data: { goalId, month, amountCents },
    },
  ];
}
