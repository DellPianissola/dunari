import { randomUUID } from 'node:crypto';
import type {
  CategoryFields,
  ChangeOperation,
  ContributionFields,
  ExpenseFields,
  GoalFields,
  IncomeFields,
} from '../src/ledger/domain/operations';

export function expenseFields(
  over: Partial<ExpenseFields> = {},
): ExpenseFields {
  return {
    name: 'Aluguel',
    categoryId: randomUUID(),
    spentById: null,
    startMonth: '2026-12',
    day: 5,
    kind: 'ONE_OFF',
    totalCents: 217000,
    installments: null,
    firstInstallment: null,
    endMonth: null,
    ...over,
  };
}

export function incomeFields(over: Partial<IncomeFields> = {}): IncomeFields {
  return {
    name: 'Salário',
    month: '2026-12',
    amountCents: 650000,
    memberId: null,
    ...over,
  };
}

export function goalFields(over: Partial<GoalFields> = {}): GoalFields {
  return {
    name: 'Reserva',
    fixedCents: 50000,
    percentBps: 1000,
    startMonth: '2026-12',
    endMonth: null,
    ...over,
  };
}

export function contributionFields(
  over: Partial<ContributionFields> = {},
): ContributionFields {
  return {
    goalId: randomUUID(),
    month: '2026-12',
    amountCents: 20000,
    ...over,
  };
}

export function categoryFields(
  over: Partial<CategoryFields> = {},
): CategoryFields {
  return { name: 'Pet', color: 'sage', icon: 'dots', archived: false, ...over };
}

export const putGoal = (
  id: string,
  over: Partial<GoalFields> = {},
): ChangeOperation => ({
  opId: randomUUID(),
  type: 'goal.put',
  id,
  data: goalFields(over),
});

export const putContribution = (
  id: string,
  over: Partial<ContributionFields> = {},
): ChangeOperation => ({
  opId: randomUUID(),
  type: 'contribution.put',
  id,
  data: contributionFields(over),
});

export const putCategory = (
  id: string,
  over: Partial<CategoryFields> = {},
): ChangeOperation => ({
  opId: randomUUID(),
  type: 'category.put',
  id,
  data: categoryFields(over),
});

export const putExpense = (
  id: string,
  over: Partial<ExpenseFields> = {},
): ChangeOperation => ({
  opId: randomUUID(),
  type: 'expense.put',
  id,
  data: expenseFields(over),
});

export const putIncome = (
  id: string,
  over: Partial<IncomeFields> = {},
): ChangeOperation => ({
  opId: randomUUID(),
  type: 'income.put',
  id,
  data: incomeFields(over),
});

export const remove = (
  type:
    'expense.delete' | 'income.delete' | 'goal.delete' | 'contribution.delete',
  id: string,
): ChangeOperation => ({ opId: randomUUID(), type, id });
