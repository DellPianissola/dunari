import type { BudgetView, Draft } from '@dunari/contracts/ledger';
import { type BudgetChange, budgetIn, type BudgetRule } from './budgets';
import { fieldsOf } from './entryForms';
import { addMonths, type YearMonth } from './month';
import { spansOverlap } from './spans';

interface Edit {
  categoryId: string;
  month: YearMonth;
  today: YearMonth;
  newId: () => string;
}

interface Stroke {
  from: YearMonth;
  to: YearMonth | null;
  rule: BudgetRule | null;
  sheds: string | null;
}

const put = (id: string, data: Omit<BudgetView, 'id' | 'deleted'>): Draft => ({
  type: 'budget.put',
  id,
  data,
});

const remove = (id: string): Draft => ({ type: 'budget.delete', id });

function paint(
  budgets: BudgetView[],
  { categoryId, newId }: Edit,
  { from, to, rule, sheds }: Stroke,
): Draft[] {
  const span = { startMonth: from, endMonth: to };
  const freed: string[] = [];
  const trims: Draft[] = [];
  const tails: Draft[] = [];
  budgets
    .filter(
      (budget) =>
        !budget.deleted &&
        budget.categoryId === categoryId &&
        spansOverlap(budget, span),
    )
    .forEach((budget) => {
      const head = budget.startMonth < from;
      const tail =
        to !== null &&
        budget.id !== sheds &&
        (budget.endMonth === null || budget.endMonth > to);
      if (head) {
        trims.push(
          put(budget.id, {
            ...fieldsOf(budget),
            endMonth: addMonths(from, -1),
          }),
        );
      }
      if (tail) {
        const rest = { ...fieldsOf(budget), startMonth: addMonths(to, 1) };
        if (head) tails.push(put(newId(), rest));
        else trims.push(put(budget.id, rest));
      }
      if (!head && !tail) freed.push(budget.id);
    });
  if (rule === null) return [...freed.map(remove), ...trims, ...tails];
  const [reused, ...gone] = freed;
  return [
    ...gone.map(remove),
    ...trims,
    ...tails,
    put(reused ?? newId(), {
      categoryId,
      ...rule,
      startMonth: from,
      endMonth: to,
    }),
  ];
}

const sameRule = (a: BudgetRule, b: BudgetRule): boolean =>
  a.fixedCents === b.fixedCents && a.percentBps === b.percentBps;

export function budgetSetDrafts(
  budgets: BudgetView[],
  { endMonth, ...rule }: Omit<BudgetChange, 'categoryId'>,
  edit: Edit,
): Draft[] {
  const { categoryId, month, today } = edit;
  const current = budgetIn(budgets, categoryId, month);
  const same = current !== null && sameRule(current, rule);
  if (current && month < today) {
    return same
      ? []
      : paint(budgets, edit, { from: month, to: month, rule, sheds: null });
  }
  if (same && current.endMonth === endMonth) return [];
  return paint(budgets, edit, {
    from: month,
    to: endMonth,
    rule,
    sheds: current?.id ?? null,
  });
}

export function budgetClearDrafts(budgets: BudgetView[], edit: Edit): Draft[] {
  const { categoryId, month, today } = edit;
  const current = budgetIn(budgets, categoryId, month);
  if (!current) return [];
  return paint(budgets, edit, {
    from: month,
    to: month < today ? month : current.endMonth,
    rule: null,
    sheds: null,
  });
}
