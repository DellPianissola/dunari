import { vi } from 'vitest';
import type {
  BudgetView,
  CategoryView,
  ContributionView,
  ExpenseView,
  GoalView,
  IncomeView,
  PaymentMethodView,
} from '@dunari/contracts/ledger';
import type { SpaceView } from '@dunari/contracts/spaces';
import type { SpaceValue } from '@dunari/core/sync/SpaceContext';

export const PAUL = {
  id: 'paul',
  name: 'Paul Atreides',
  email: 'paul@dunari.test',
  emailVerified: true,
};

export const SOLO: SpaceView = {
  id: 's1',
  name: 'Minhas finanças',
  role: 'OWNER',
  members: [
    { userId: 'paul', name: 'Paul Atreides', role: 'OWNER', active: true },
  ],
};

export const SHARED: SpaceView = {
  ...SOLO,
  name: 'Nossas finanças',
  members: [
    ...SOLO.members,
    { userId: 'chani', name: 'Chani', role: 'MEMBER', active: true },
  ],
};

export const CATEGORIES: CategoryView[] = [
  {
    id: 'home',
    name: 'Moradia',
    color: 'copper',
    icon: 'home',
    position: 0,
    archived: false,
    deleted: false,
  },
  {
    id: 'market',
    name: 'Mercado',
    color: 'teal',
    icon: 'cart',
    position: 1,
    archived: false,
    deleted: false,
  },
  {
    id: 'old',
    name: 'Antiga',
    color: 'slate',
    icon: 'dots',
    position: 2,
    archived: true,
    deleted: false,
  },
];

export function method(
  patch: Partial<PaymentMethodView> = {},
): PaymentMethodView {
  return {
    id: 'card',
    name: 'Nubank',
    color: 'plum',
    ownerId: null,
    closingDay: null,
    position: 0,
    archived: false,
    deleted: false,
    ...patch,
  };
}

export const METHODS: PaymentMethodView[] = [
  method({ ownerId: 'chani', closingDay: 20 }),
  method({ id: 'pix', name: 'Pix', color: 'teal', position: 1 }),
  method({ id: 'check', name: 'Cheque', position: 2, archived: true }),
];

export function expense(patch: Partial<ExpenseView> = {}): ExpenseView {
  return {
    id: 'e1',
    name: 'Aluguel',
    categoryId: 'home',
    spentById: null,
    startMonth: '2026-12',
    day: null,
    kind: 'ONE_OFF',
    totalCents: 100000,
    installments: null,
    firstInstallment: null,
    paidWithId: null,
    afterClosing: false,
    endMonth: null,
    deleted: false,
    ...patch,
  };
}

export function income(patch: Partial<IncomeView> = {}): IncomeView {
  return {
    id: 'i1',
    name: 'Salário',
    month: '2026-12',
    amountCents: 500000,
    memberId: null,
    deleted: false,
    ...patch,
  };
}

export function goal(patch: Partial<GoalView> = {}): GoalView {
  return {
    id: 'g1',
    name: 'Reserva',
    fixedCents: 50000,
    percentBps: 0,
    startMonth: '2026-12',
    endMonth: null,
    deleted: false,
    ...patch,
  };
}

export function budget(patch: Partial<BudgetView> = {}): BudgetView {
  return {
    id: 'b1',
    categoryId: 'home',
    fixedCents: 200000,
    percentBps: 0,
    startMonth: '2026-12',
    endMonth: null,
    deleted: false,
    ...patch,
  };
}

export function contribution(
  patch: Partial<ContributionView> = {},
): ContributionView {
  return {
    id: 'c1',
    goalId: 'g1',
    month: '2026-12',
    amountCents: 20000,
    deleted: false,
    ...patch,
  };
}

export function spaceValue(patch: Partial<SpaceValue> = {}): SpaceValue {
  return {
    space: SOLO,
    categories: CATEGORIES,
    expenses: [],
    incomes: [],
    goals: [],
    contributions: [],
    paymentMethods: [],
    budgets: [],
    objectives: [],
    deposits: [],
    openingBalances: [],
    loaded: true,
    status: 'idle',
    pending: 0,
    saveExpense: vi.fn(),
    removeExpense: vi.fn(),
    saveIncome: vi.fn(),
    removeIncome: vi.fn(),
    addExpenses: vi.fn(),
    saveGoal: vi.fn(),
    endGoal: vi.fn(),
    setGoalDone: vi.fn(),
    setBudget: vi.fn(),
    clearBudget: vi.fn(),
    saveCategory: vi.fn(),
    savePaymentMethod: vi.fn(),
    saveObjective: vi.fn(),
    removeObjective: vi.fn(),
    addDeposit: vi.fn(),
    removeDeposit: vi.fn(),
    saveOpening: vi.fn(),
    removeOpening: vi.fn(),
    applyChanges: vi.fn(),
    sync: vi.fn(),
    ...patch,
  };
}

export const FEED = {
  cursor: 1,
  categories: [],
  expenses: [],
  incomes: [],
  goals: [],
  contributions: [],
  paymentMethods: [],
  budgets: [],
  objectives: [],
  deposits: [],
  openingBalances: [],
};
export const REJECTED = { status: 401, body: { message: 'Sessão encerrada.' } };
export const SIGNED_IN = {
  '/auth/refresh': { status: 200, body: { accessToken: 'a' } },
  '/auth/me': { status: 200, body: PAUL },
  '/spaces': { status: 200, body: [SOLO] },
  '/spaces/s1/changes': { status: 200, body: FEED },
};
