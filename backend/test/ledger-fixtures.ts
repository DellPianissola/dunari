import { randomUUID } from 'node:crypto';
import type {
  BudgetFields,
  CategoryFields,
  ChangeOperation,
  ContributionFields,
  DepositFields,
  ExpenseFields,
  GoalFields,
  IncomeFields,
  ObjectiveFields,
  OpeningBalanceFields,
  PaymentMethodFields,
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
    paidWithId: null,
    afterClosing: false,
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

export function budgetFields(over: Partial<BudgetFields> = {}): BudgetFields {
  return {
    categoryId: randomUUID(),
    fixedCents: 80000,
    percentBps: 0,
    startMonth: '2026-12',
    endMonth: null,
    ...over,
  };
}

export function objectiveFields(
  over: Partial<ObjectiveFields> = {},
): ObjectiveFields {
  return { name: 'Viagem', targetCents: 800000, featured: false, ...over };
}

export function depositFields(
  over: Partial<DepositFields> = {},
): DepositFields {
  return {
    objectiveId: randomUUID(),
    month: '2026-12',
    amountCents: 30000,
    ...over,
  };
}

export function openingFields(
  over: Partial<OpeningBalanceFields> = {},
): OpeningBalanceFields {
  return { month: '2026-12', amountCents: 150000, ...over };
}

export function categoryFields(
  over: Partial<CategoryFields> = {},
): CategoryFields {
  return { name: 'Pet', color: 'sage', icon: 'dots', archived: false, ...over };
}

export function paymentMethodFields(
  over: Partial<PaymentMethodFields> = {},
): PaymentMethodFields {
  return {
    name: 'Nubank',
    color: 'plum',
    ownerId: null,
    closingDay: null,
    archived: false,
    ...over,
  };
}

export const putPaymentMethod = (
  id: string,
  over: Partial<PaymentMethodFields> = {},
): ChangeOperation => ({
  opId: randomUUID(),
  type: 'paymentMethod.put',
  id,
  data: paymentMethodFields(over),
});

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

export const putBudget = (
  id: string,
  over: Partial<BudgetFields> = {},
): ChangeOperation => ({
  opId: randomUUID(),
  type: 'budget.put',
  id,
  data: budgetFields(over),
});

export const putObjective = (
  id: string,
  over: Partial<ObjectiveFields> = {},
): ChangeOperation => ({
  opId: randomUUID(),
  type: 'objective.put',
  id,
  data: objectiveFields(over),
});

export const putDeposit = (
  id: string,
  over: Partial<DepositFields> = {},
): ChangeOperation => ({
  opId: randomUUID(),
  type: 'deposit.put',
  id,
  data: depositFields(over),
});

export const putOpening = (
  id: string,
  over: Partial<OpeningBalanceFields> = {},
): ChangeOperation => ({
  opId: randomUUID(),
  type: 'opening.put',
  id,
  data: openingFields(over),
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
  type: Exclude<ChangeOperation, { data: unknown }>['type'],
  id: string,
): ChangeOperation => ({ opId: randomUUID(), type, id });
