import type { SpaceMemberView } from '@dunari/contracts/spaces';
import type { SpaceData } from '../sync/spaceStore';
import { budgetIn, monthBudgets } from './budgets';
import { activeCategories, categoryOf, FALLBACK_CATEGORY } from './categories';
import { goalActiveIn, goalsOfMonth } from './goals';
import {
  activeMembers,
  byCategory,
  monthEntries,
  monthIncomes,
  monthSummary,
  yearRows,
  yearTotals,
} from './ledger';
import {
  monthOf,
  monthsOfYear,
  type YearMonth,
  YEAR_RANGE,
  yearOf,
} from './month';
import { objectiveRows } from './objectives';
import { activeMethods, byPaymentMethod, methodOf } from './paymentMethods';
import { plainText } from './text';

export const READ_TOOLS = [
  'get_month_summary',
  'get_year_summary',
  'list_entries',
  'list_categories',
  'list_goals',
  'list_payment_methods',
] as const;
export const PROPOSE_TOOL = 'propose_changes';
export const ASSISTANT_TOOL_NAMES = [...READ_TOOLS, PROPOSE_TOOL] as const;
export const ASSISTANT_LIMITS = {
  maxMessages: 120,
  maxUserChars: 2000,
  maxToolResultChars: 60_000,
  maxConversationChars: 200_000,
  maxChanges: 30,
  maxDeletes: 10,
  maxRounds: 8,
} as const;

export type ReadTool = (typeof READ_TOOLS)[number];

export interface AssistantContext {
  data: SpaceData;
  members: SpaceMemberView[];
  today: Date;
}

export class AssistantToolError extends Error {}

const MEMBER_ALIAS = 'membro';
const FORMER_ALIAS = 'ex-membro';
const YEAR_MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

export const categoryNameOf = (
  categories: SpaceData['categories'],
  id: string,
): string => categoryOf(categories, id)?.name ?? FALLBACK_CATEGORY;

export const isReadTool = (name: string): name is ReadTool =>
  (READ_TOOLS as readonly string[]).includes(name);

export const isIntBetween = (
  value: unknown,
  min: number,
  max: number,
): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max;

export function isYearMonth(value: unknown): value is YearMonth {
  if (typeof value !== 'string') return false;
  const year = Number(YEAR_MONTH.exec(value)?.[1]);
  return year >= YEAR_RANGE.min && year <= YEAR_RANGE.max;
}

export function memberAlias(
  members: SpaceMemberView[],
  userId: string | null,
): string | null {
  if (userId === null) return null;
  const index = activeMembers(members).findIndex(
    (member) => member.userId === userId,
  );
  return index < 0 ? FORMER_ALIAS : `${MEMBER_ALIAS} ${index + 1}`;
}

export function withMemberNames(
  text: string,
  members: SpaceMemberView[],
): string {
  const active = activeMembers(members);
  return text.replace(
    new RegExp(`\\b${MEMBER_ALIAS} (\\d+)\\b`, 'gi'),
    (alias, position: string) => active[Number(position) - 1]?.name ?? alias,
  );
}

function monthFrom(input: Record<string, unknown>, today: Date): YearMonth {
  if (input.month === undefined) return monthOf(today);
  if (!isYearMonth(input.month)) {
    throw new AssistantToolError('`month` precisa ser AAAA-MM.');
  }
  return input.month;
}

function monthSummaryOf(month: YearMonth, { data }: AssistantContext) {
  const entries = monthEntries(data.expenses, month);
  const limits = monthBudgets(data, month);
  const goals = goalsOfMonth(data, month);
  return {
    month,
    ...monthSummary(data.expenses, data.incomes, month),
    byCategory: byCategory(entries, data.categories).map((share) => {
      const limit = limits.find((row) => row.category.id === share.item.id);
      return {
        categoryId: share.item.id,
        name: share.item.name,
        cents: share.cents,
        percent: share.percent,
        limitCents: limit?.limitCents ?? null,
        overLimit: limit?.over ?? false,
      };
    }),
    byPaymentMethod: byPaymentMethod(entries, data.paymentMethods).map(
      (share) => ({ name: share.item.name, cents: share.cents }),
    ),
    goals: goals.rows.map((row) => ({
      id: row.goal.id,
      name: row.goal.name,
      targetCents: row.targetCents,
      doneCents: row.doneCents,
      met: row.met,
    })),
    leftAfterGoalsCents: goals.leftCents,
  };
}

function yearSummaryOf(input: Record<string, unknown>, ctx: AssistantContext) {
  const year = input.year ?? yearOf(monthOf(ctx.today));
  if (!isIntBetween(year, YEAR_RANGE.min, YEAR_RANGE.max)) {
    throw new AssistantToolError(
      '`year` precisa ser um ano com quatro dígitos.',
    );
  }
  const { expenses, incomes, categories } = ctx.data;
  const rows = yearRows(expenses, incomes, year);
  const totals = new Map<string, number>();
  for (const month of monthsOfYear(year)) {
    for (const entry of monthEntries(expenses, month)) {
      const { categoryId } = entry.expense;
      totals.set(categoryId, (totals.get(categoryId) ?? 0) + entry.cents);
    }
  }
  return {
    year,
    months: rows.map(({ month, incomeCents, expenseCents, balanceCents }) => ({
      month,
      incomeCents,
      expenseCents,
      balanceCents,
    })),
    totals: yearTotals(rows),
    byCategory: [...totals]
      .map(([categoryId, cents]) => ({
        categoryId,
        name: categoryNameOf(categories, categoryId),
        cents,
      }))
      .sort((a, b) => b.cents - a.cents),
  };
}

function entriesOf(input: Record<string, unknown>, ctx: AssistantContext) {
  const { data, members } = ctx;
  const month = monthFrom(input, ctx.today);
  const text = typeof input.text === 'string' ? plainText(input.text) : '';
  const named = (name: string) => plainText(name).includes(text);
  const wants = (kind: string) =>
    input.kind === undefined || input.kind === kind;
  const inCategory = typeof input.categoryId === 'string';
  return {
    month,
    expenses: wants('expense')
      ? monthEntries(data.expenses, month)
          .filter(
            ({ expense }) =>
              named(expense.name) &&
              (!inCategory || expense.categoryId === input.categoryId),
          )
          .map(({ expense, cents, installment }) => ({
            id: expense.id,
            name: expense.name,
            cents,
            categoryId: expense.categoryId,
            category: categoryNameOf(data.categories, expense.categoryId),
            day: expense.day,
            kind: expense.kind,
            installment: installment
              ? `${installment.current}/${installment.total}`
              : null,
            spentBy: memberAlias(members, expense.spentById),
            paidWith:
              methodOf(data.paymentMethods, expense.paidWithId)?.name ?? null,
          }))
      : [],
    incomes:
      wants('income') && !inCategory
        ? monthIncomes(data.incomes, month)
            .filter((income) => named(income.name))
            .map((income) => ({
              id: income.id,
              name: income.name,
              amountCents: income.amountCents,
              member: memberAlias(members, income.memberId),
            }))
        : [],
  };
}

function categoriesOf({ data, today }: AssistantContext) {
  const month = monthOf(today);
  return activeCategories(data.categories).map((category) => {
    const limit = budgetIn(data.budgets, category.id, month);
    return {
      id: category.id,
      name: category.name,
      limit: limit && {
        id: limit.id,
        fixedCents: limit.fixedCents,
        percentBps: limit.percentBps,
        startMonth: limit.startMonth,
        endMonth: limit.endMonth,
      },
    };
  });
}

function goalsOf({ data, today }: AssistantContext) {
  const month = monthOf(today);
  return {
    goals: data.goals
      .filter(
        (goal) =>
          goalActiveIn(goal, month) ||
          (!goal.deleted && goal.startMonth > month),
      )
      .map(({ id, name, fixedCents, percentBps, startMonth, endMonth }) => ({
        id,
        name,
        fixedCents,
        percentBps,
        startMonth,
        endMonth,
      })),
    objectives: objectiveRows(data.objectives, data.deposits).map((row) => ({
      id: row.objective.id,
      name: row.objective.name,
      targetCents: row.objective.targetCents,
      savedCents: row.savedCents,
      leftCents: row.leftCents,
      deposits: data.deposits
        .filter(
          (item) => item.objectiveId === row.objective.id && !item.deleted,
        )
        .map(({ id, month, amountCents }) => ({ id, month, amountCents })),
    })),
  };
}

function methodsOf({ data, members }: AssistantContext) {
  return activeMethods(data.paymentMethods).map((method) => ({
    id: method.id,
    name: method.name,
    closingDay: method.closingDay,
    owner: memberAlias(members, method.ownerId),
  }));
}

export function readTool(
  name: ReadTool,
  input: unknown,
  ctx: AssistantContext,
): unknown {
  const given = (input ?? {}) as Record<string, unknown>;
  switch (name) {
    case 'get_month_summary':
      return monthSummaryOf(monthFrom(given, ctx.today), ctx);
    case 'get_year_summary':
      return yearSummaryOf(given, ctx);
    case 'list_entries':
      return entriesOf(given, ctx);
    case 'list_categories':
      return categoriesOf(ctx);
    case 'list_goals':
      return goalsOf(ctx);
    case 'list_payment_methods':
      return methodsOf(ctx);
  }
}
