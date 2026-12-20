export type ExpenseKind = 'ONE_OFF' | 'INSTALLMENT' | 'RECURRING';

export interface CategoryView {
  id: string;
  name: string;
  color: string;
  icon: string;
  position: number;
  archived: boolean;
  deleted: boolean;
}

export interface ExpenseFields {
  name: string;
  categoryId: string;
  spentById: string | null;
  startMonth: string;
  day: number | null;
  kind: ExpenseKind;
  totalCents: number;
  installments: number | null;
  firstInstallment: number | null;
  endMonth: string | null;
}

export interface ExpenseView extends ExpenseFields {
  id: string;
  deleted: boolean;
}

export interface IncomeFields {
  name: string;
  month: string;
  amountCents: number;
  memberId: string | null;
}

export interface IncomeView extends IncomeFields {
  id: string;
  deleted: boolean;
}

export type ChangeOperation = { opId: string } & (
  | { type: 'expense.put'; id: string; data: ExpenseFields }
  | { type: 'expense.delete'; id: string }
  | { type: 'income.put'; id: string; data: IncomeFields }
  | { type: 'income.delete'; id: string }
);

export interface PushChangesPayload {
  operations: ChangeOperation[];
}

export interface OperationResult {
  opId: string;
  id: string;
  status: 'applied' | 'rejected';
  reason?: string;
}

export interface PushChangesResult {
  results: OperationResult[];
}

export interface ChangeFeed {
  cursor: number;
  categories: CategoryView[];
  expenses: ExpenseView[];
  incomes: IncomeView[];
}
