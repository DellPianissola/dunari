export type ExpenseKind = 'ONE_OFF' | 'INSTALLMENT' | 'RECURRING';

export interface CategoryFields {
  name: string;
  color: string;
  icon: string;
  archived: boolean;
}

export interface CategoryView extends CategoryFields {
  id: string;
  position: number;
  deleted: boolean;
}

export interface PaymentMethodFields {
  name: string;
  color: string;
  ownerId: string | null;
  closingDay: number | null;
  archived: boolean;
}

export interface PaymentMethodView extends PaymentMethodFields {
  id: string;
  position: number;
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
  paidWithId: string | null;
  afterClosing: boolean;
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

export interface GoalFields {
  name: string;
  fixedCents: number;
  percentBps: number;
  startMonth: string;
  endMonth: string | null;
}

export interface GoalView extends GoalFields {
  id: string;
  deleted: boolean;
}

export interface ContributionFields {
  goalId: string;
  month: string;
  amountCents: number;
}

export interface ContributionView extends ContributionFields {
  id: string;
  deleted: boolean;
}

export interface BudgetFields {
  categoryId: string;
  fixedCents: number;
  percentBps: number;
  startMonth: string;
  endMonth: string | null;
}

export interface BudgetView extends BudgetFields {
  id: string;
  deleted: boolean;
}

export interface ObjectiveFields {
  name: string;
  targetCents: number;
  featured: boolean;
}

export interface ObjectiveView extends ObjectiveFields {
  id: string;
  deleted: boolean;
}

export interface DepositFields {
  objectiveId: string;
  month: string;
  amountCents: number;
}

export interface DepositView extends DepositFields {
  id: string;
  deleted: boolean;
}

export interface OpeningBalanceFields {
  month: string;
  amountCents: number;
}

export interface OpeningBalanceView extends OpeningBalanceFields {
  id: string;
  deleted: boolean;
}

export type ChangeOperation = { opId: string } & (
  | { type: 'expense.put'; id: string; data: ExpenseFields }
  | { type: 'expense.delete'; id: string }
  | { type: 'income.put'; id: string; data: IncomeFields }
  | { type: 'income.delete'; id: string }
  | { type: 'category.put'; id: string; data: CategoryFields }
  | { type: 'paymentMethod.put'; id: string; data: PaymentMethodFields }
  | { type: 'goal.put'; id: string; data: GoalFields }
  | { type: 'goal.delete'; id: string }
  | { type: 'contribution.put'; id: string; data: ContributionFields }
  | { type: 'contribution.delete'; id: string }
  | { type: 'budget.put'; id: string; data: BudgetFields }
  | { type: 'budget.delete'; id: string }
  | { type: 'objective.put'; id: string; data: ObjectiveFields }
  | { type: 'objective.delete'; id: string }
  | { type: 'deposit.put'; id: string; data: DepositFields }
  | { type: 'deposit.delete'; id: string }
  | { type: 'opening.put'; id: string; data: OpeningBalanceFields }
  | { type: 'opening.delete'; id: string }
);

export type Draft<T = ChangeOperation> = T extends unknown
  ? Omit<T, 'opId'>
  : never;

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
  paymentMethods: PaymentMethodView[];
  expenses: ExpenseView[];
  incomes: IncomeView[];
  goals: GoalView[];
  contributions: ContributionView[];
  budgets: BudgetView[];
  objectives: ObjectiveView[];
  deposits: DepositView[];
  openingBalances: OpeningBalanceView[];
}
