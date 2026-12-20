import { randomUUID } from 'node:crypto';
import type {
  ChangeOperation,
  ExpenseFields,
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
  type: 'expense.delete' | 'income.delete',
  id: string,
): ChangeOperation => ({ opId: randomUUID(), type, id });
