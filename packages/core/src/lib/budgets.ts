import type {
  BudgetFields,
  BudgetView,
  CategoryView,
} from '@dunari/contracts/ledger';
import type { SpaceData } from '../sync/spaceStore';
import { offeredCategories } from './categories';
import type { Built } from './entryForms';
import {
  buildRule,
  coverage,
  endOf,
  type GoalRepeat,
  type GoalRule,
  GOAL_TEXTS,
  goalRule,
  goalTargetCents,
  incomeCentsIn,
  percentText,
  repeatOf,
} from './goals';
import { weightIn } from './ledger';
import { formatAmount, formatCents, type Money } from './money';
import { addMonths, monthLabel, type YearMonth } from './month';
import { reaches, type ShareRoom } from './spans';

export const BUDGET_TEXTS = {
  panel: 'Limites do mês',
  add: 'Definir limite',
  newBudget: 'Novo limite',
  editBudget: 'Editar limite',
  category: 'Categoria',
  amount: 'Limite',
  amountHint:
    'Use um valor fixo, uma parte das entradas do mês ou os dois somados.',
  fixed: GOAL_TEXTS.fixed,
  percent: GOAL_TEXTS.percent,
  repeat: GOAL_TEXTS.repeat,
  until: GOAL_TEXTS.until,
  none: 'Nenhum limite neste mês',
  used: 'Usado',
  left: 'Restam',
  past: 'Passou',
  save: 'Salvar limite',
  remove: 'Tirar limite',
  confirmRemove: 'Tirar',
  removeHint:
    'O limite para de valer a partir deste mês. Os meses anteriores ficam como estão.',
} as const;

export function budgetIn(
  budgets: BudgetView[],
  categoryId: string,
  month: YearMonth,
): BudgetView | null {
  return (
    budgets.find(
      (budget) =>
        !budget.deleted &&
        budget.categoryId === categoryId &&
        budget.startMonth <= month &&
        reaches(budget, month),
    ) ?? null
  );
}

export interface BudgetRow {
  category: CategoryView;
  budget: BudgetView;
  limitCents: number;
  usedCents: number;
  leftCents: number;
  percent: number;
  fill: number;
  over: boolean;
}

export function monthBudgets(
  ledger: Pick<SpaceData, 'budgets' | 'categories' | 'expenses' | 'incomes'>,
  month: YearMonth,
): BudgetRow[] {
  const incomeCents = incomeCentsIn(ledger.incomes, month);
  return ledger.categories
    .filter((category) => !category.deleted)
    .sort((a, b) => a.position - b.position)
    .flatMap((category) => {
      const budget = budgetIn(ledger.budgets, category.id, month);
      if (!budget) return [];
      const usedCents = ledger.expenses
        .filter((expense) => expense.categoryId === category.id)
        .reduce((total, expense) => total + weightIn(expense, month), 0);
      const limitCents = goalTargetCents(budget, incomeCents);
      const over = usedCents > limitCents;
      const spent = over ? 100 : 0;
      return [
        {
          category,
          budget,
          limitCents,
          usedCents,
          leftCents: limitCents - usedCents,
          percent:
            limitCents > 0 ? Math.floor((usedCents * 100) / limitCents) : spent,
          fill: limitCents > 0 ? coverage(usedCents, limitCents) : spent,
          over,
        },
      ];
    });
}

export const budgetRule = (
  { budget }: BudgetRow,
  money: Money = formatCents,
): string | null => (budget.percentBps > 0 ? goalRule(budget, money) : null);

export const budgetCaption = (
  row: BudgetRow,
  money: Money = formatCents,
): string => `${money(row.usedCents)} de ${money(row.limitCents)}`;

export const budgetUsed = (
  row: BudgetRow,
  money: Money = formatCents,
): string => `${BUDGET_TEXTS.used} ${money(row.usedCents)}`;

export const budgetLeft = (
  row: BudgetRow,
  money: Money = formatCents,
): string =>
  row.over
    ? `${BUDGET_TEXTS.past} ${money(-row.leftCents)}`
    : `${BUDGET_TEXTS.left} ${money(row.leftCents)}`;

export function budgetChoices(
  categories: CategoryView[],
  budgets: BudgetView[],
  month: YearMonth,
): CategoryView[] {
  return offeredCategories(categories, null).filter(
    (category) => !budgetIn(budgets, category.id, month),
  );
}

export interface BudgetFormValues {
  categoryId: string;
  fixed: string;
  percent: string;
  repeat: GoalRepeat;
  until: YearMonth;
}

export type BudgetChange = Pick<
  BudgetFields,
  'categoryId' | 'fixedCents' | 'percentBps' | 'endMonth'
>;

export type BudgetRule = GoalRule;

export function emptyBudgetForm(
  month: YearMonth,
  open: CategoryView[],
): BudgetFormValues {
  return {
    categoryId: open[0]?.id ?? '',
    fixed: '',
    percent: '',
    repeat: 'ONCE',
    until: addMonths(month, 1),
  };
}

export function budgetFormOf(
  budget: BudgetView,
  month: YearMonth,
): BudgetFormValues {
  const repeat = repeatOf(budget, month);
  return {
    categoryId: budget.categoryId,
    fixed: budget.fixedCents > 0 ? formatAmount(budget.fixedCents) : '',
    percent: budget.percentBps > 0 ? percentText(budget.percentBps) : '',
    repeat,
    until:
      repeat === 'UNTIL' && budget.endMonth
        ? budget.endMonth
        : addMonths(month, 1),
  };
}

export function buildBudget(
  values: BudgetFormValues,
  month: YearMonth,
  room?: ShareRoom,
): Built<BudgetChange> {
  if (!values.categoryId) return { missing: 'Escolha a categoria' };
  const endMonth = endOf(values, month);
  const rule = buildRule(values, 'Informe o limite', room?.(endMonth));
  if ('missing' in rule) return rule;
  return {
    fields: {
      categoryId: values.categoryId,
      ...rule.fields,
      endMonth,
    },
  };
}

export function budgetLabels(past: boolean, month: YearMonth) {
  if (!past) return BUDGET_TEXTS;
  return {
    save: BUDGET_TEXTS.save,
    remove: BUDGET_TEXTS.remove,
    confirmRemove: BUDGET_TEXTS.confirmRemove,
    removeHint: `O limite sai só de ${monthLabel(month).toLowerCase()}. Os outros meses ficam como estão.`,
  };
}
