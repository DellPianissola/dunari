import type {
  BudgetView,
  ContributionView,
  DepositView,
  GoalView,
  ObjectiveView,
  PaymentMethodView,
} from '@dunari/contracts/ledger';
import type {
  CategoryView,
  ExpenseView,
  IncomeView,
  SpaceView,
} from '@dunari/core/api/spaces';
import type { SpacesValue, SpaceValue } from '@dunari/core/sync/SpaceContext';

export const SPACE: SpaceView = {
  id: 'space-1',
  name: 'Nossas Finanças',
  role: 'OWNER',
  members: [
    { userId: 'ana', name: 'Ana', role: 'OWNER', active: true },
    { userId: 'bia', name: 'Bia', role: 'MEMBER', active: true },
  ],
};

export const SOLO_SPACE: SpaceView = {
  ...SPACE,
  name: 'Minhas Finanças',
  members: [SPACE.members[0]],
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
    color: 'sand',
    icon: 'cart',
    position: 1,
    archived: false,
    deleted: false,
  },
];

export const METHODS: PaymentMethodView[] = [
  {
    id: 'card',
    name: 'Nubank',
    color: 'plum',
    ownerId: 'bia',
    closingDay: 20,
    position: 0,
    archived: false,
    deleted: false,
  },
  {
    id: 'pix',
    name: 'Pix',
    color: 'teal',
    ownerId: null,
    closingDay: null,
    position: 1,
    archived: false,
    deleted: false,
  },
  {
    id: 'check',
    name: 'Cheque',
    color: 'slate',
    ownerId: null,
    closingDay: null,
    position: 2,
    archived: true,
    deleted: false,
  },
];

export function expenseView(patch: Partial<ExpenseView> = {}): ExpenseView {
  return {
    id: 'expense-1',
    name: 'Aluguel',
    categoryId: 'home',
    spentById: null,
    startMonth: '2026-12',
    day: 5,
    kind: 'RECURRING',
    totalCents: 217000,
    installments: null,
    firstInstallment: null,
    paidWithId: null,
    afterClosing: false,
    endMonth: null,
    deleted: false,
    ...patch,
  };
}

export function incomeView(patch: Partial<IncomeView> = {}): IncomeView {
  return {
    id: 'income-1',
    name: 'Salário',
    month: '2026-12',
    amountCents: 650000,
    memberId: 'ana',
    deleted: false,
    ...patch,
  };
}

export function goalView(patch: Partial<GoalView> = {}): GoalView {
  return {
    id: 'goal-1',
    name: 'Reserva',
    fixedCents: 50000,
    percentBps: 1000,
    startMonth: '2026-10',
    endMonth: null,
    deleted: false,
    ...patch,
  };
}

export function contributionView(
  patch: Partial<ContributionView> = {},
): ContributionView {
  return {
    id: 'contribution-1',
    goalId: 'goal-1',
    month: '2026-12',
    amountCents: 30000,
    deleted: false,
    ...patch,
  };
}

export function budgetView(patch: Partial<BudgetView> = {}): BudgetView {
  return {
    id: 'budget-1',
    categoryId: 'home',
    fixedCents: 250000,
    percentBps: 0,
    startMonth: '2026-12',
    endMonth: null,
    deleted: false,
    ...patch,
  };
}

export function objectiveView(
  patch: Partial<ObjectiveView> = {},
): ObjectiveView {
  return {
    id: 'trip',
    name: 'Viagem',
    targetCents: 1000000,
    featured: true,
    deleted: false,
    ...patch,
  };
}

export function depositView(patch: Partial<DepositView> = {}): DepositView {
  return {
    id: 'deposit-1',
    objectiveId: 'trip',
    month: '2026-11',
    amountCents: 250000,
    deleted: false,
    ...patch,
  };
}

export function spaceValue(patch: Partial<SpaceValue> = {}): SpaceValue {
  return {
    space: SPACE,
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
    saveExpense: jest.fn(),
    removeExpense: jest.fn(),
    saveIncome: jest.fn(),
    removeIncome: jest.fn(),
    addExpenses: jest.fn(),
    saveGoal: jest.fn(),
    endGoal: jest.fn(),
    setGoalDone: jest.fn(),
    setBudget: jest.fn(),
    clearBudget: jest.fn(),
    saveCategory: jest.fn(),
    savePaymentMethod: jest.fn(),
    saveObjective: jest.fn(),
    removeObjective: jest.fn(),
    addDeposit: jest.fn(),
    removeDeposit: jest.fn(),
    saveOpening: jest.fn(),
    removeOpening: jest.fn(),
    applyChanges: jest.fn(),
    sync: jest.fn(),
    ...patch,
  };
}

export function spacesValue(patch: Partial<SpacesValue> = {}): SpacesValue {
  return {
    spaces: [SPACE],
    current: SPACE,
    switchSpace: jest.fn(),
    refreshSpaces: jest.fn(),
    ...patch,
  };
}
