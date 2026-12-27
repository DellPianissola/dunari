import type {
  BudgetView,
  CategoryView,
  ExpenseView,
} from '@dunari/contracts/ledger';

export const budget = (over: Partial<BudgetView> = {}): BudgetView => ({
  id: 'budget',
  categoryId: 'food',
  fixedCents: 80000,
  percentBps: 0,
  startMonth: '2026-03',
  endMonth: null,
  deleted: false,
  ...over,
});

export const budgetCategory = (
  over: Partial<CategoryView> = {},
): CategoryView => ({
  id: 'food',
  name: 'Mercado',
  color: 'sage',
  icon: 'cart',
  position: 0,
  archived: false,
  deleted: false,
  ...over,
});

export const spent = (over: Partial<ExpenseView> = {}): ExpenseView => ({
  id: 'spent',
  name: 'Feira',
  categoryId: 'food',
  spentById: null,
  startMonth: '2026-03',
  day: null,
  kind: 'ONE_OFF',
  totalCents: 30000,
  installments: null,
  firstInstallment: null,
  paidWithId: null,
  afterClosing: false,
  endMonth: null,
  deleted: false,
  ...over,
});
