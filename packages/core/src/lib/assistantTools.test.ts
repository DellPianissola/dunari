import shared from '../../../../shared/assistant.json';
import type { SpaceMemberView } from '@dunari/contracts/spaces';
import type { IncomeView } from '@dunari/contracts/ledger';
import { budget, budgetCategory, spent } from '../../testing/budgets';
import { contribution, goal } from '../../testing/goals';
import type { SpaceData } from '../sync/spaceStore';
import {
  ASSISTANT_LIMITS,
  ASSISTANT_TOOL_NAMES,
  type AssistantContext,
  AssistantToolError,
  memberAlias,
  readTool,
  withMemberNames,
} from './assistantTools';

const members: SpaceMemberView[] = [
  { userId: 'paul', name: 'Paul', role: 'OWNER', active: true },
  { userId: 'gone', name: 'Duncan', role: 'MEMBER', active: false },
  { userId: 'chani', name: 'Chani', role: 'MEMBER', active: true },
];

const salary: IncomeView = {
  id: 'salary',
  name: 'Salário',
  month: '2026-03',
  amountCents: 500000,
  memberId: 'chani',
  deleted: false,
};

const EMPTY: SpaceData = {
  categories: [],
  paymentMethods: [],
  expenses: [],
  incomes: [],
  goals: [],
  contributions: [],
  budgets: [],
  objectives: [],
  deposits: [],
  openingBalances: [],
};

const context = (data: Partial<SpaceData> = {}): AssistantContext => ({
  data: {
    ...EMPTY,
    categories: [
      budgetCategory(),
      budgetCategory({ id: 'home', name: 'Moradia', position: 1 }),
    ],
    expenses: [
      spent({ spentById: 'paul' }),
      spent({
        id: 'sofa',
        name: 'Sofá',
        categoryId: 'home',
        kind: 'INSTALLMENT',
        totalCents: 100000,
        installments: 10,
        firstInstallment: 1,
        startMonth: '2026-02',
      }),
    ],
    incomes: [salary],
    ...data,
  },
  members,
  today: new Date(2026, 2, 15),
});

describe('assistant tool names', () => {
  it('mirror the shared contract', () => {
    expect([...ASSISTANT_TOOL_NAMES]).toEqual(
      shared.tools.map((tool) => tool.name),
    );
    const { tools: _tools, ...limits } = shared;
    expect(ASSISTANT_LIMITS).toEqual({ ...limits, maxRounds: 8 });
  });
});

describe('member aliases', () => {
  it('number the active members and hide who left', () => {
    expect(memberAlias(members, 'paul')).toBe('membro 1');
    expect(memberAlias(members, 'chani')).toBe('membro 2');
    expect(memberAlias(members, 'gone')).toBe('ex-membro');
    expect(memberAlias(members, null)).toBeNull();
  });

  it('turn back into names on the screen', () => {
    expect(
      withMemberNames('O Membro 2 gastou mais que membro 1.', members),
    ).toBe('O Chani gastou mais que Paul.');
    expect(withMemberNames('membro 9', members)).toBe('membro 9');
  });
});

describe('get_month_summary', () => {
  it('gives the totals the month screen shows', () => {
    const summary = readTool(
      'get_month_summary',
      {},
      context({ budgets: [budget({ fixedCents: 20000 })] }),
    );
    expect(summary).toEqual(
      expect.objectContaining({
        month: '2026-03',
        incomeCents: 500000,
        expenseCents: 40000,
        balanceCents: 460000,
        byCategory: [
          {
            categoryId: 'food',
            name: 'Mercado',
            cents: 30000,
            percent: 75,
            limitCents: 20000,
            overLimit: true,
          },
          {
            categoryId: 'home',
            name: 'Moradia',
            cents: 10000,
            percent: 25,
            limitCents: null,
            overLimit: false,
          },
        ],
      }),
    );
  });

  it('reports the goals of the month and what is left after them', () => {
    const summary = readTool(
      'get_month_summary',
      { month: '2026-03' },
      context({ goals: [goal()], contributions: [contribution()] }),
    ) as { goals: unknown[]; leftAfterGoalsCents: number };
    expect(summary.goals).toEqual([
      {
        id: 'goal',
        name: 'Reserva',
        targetCents: 50000,
        doneCents: 20000,
        met: false,
      },
    ]);
    expect(summary.leftAfterGoalsCents).toBeLessThan(460000);
  });

  it('refuses a month it cannot read', () => {
    expect(() =>
      readTool('get_month_summary', { month: 'março' }, context()),
    ).toThrow(AssistantToolError);
  });
});

describe('get_year_summary', () => {
  it('adds each category across the year', () => {
    const year = readTool('get_year_summary', { year: 2026 }, context()) as {
      months: { month: string; expenseCents: number }[];
      totals: { expenseCents: number };
      byCategory: unknown[];
    };
    expect(year.months).toHaveLength(12);
    expect(year.months[1]).toEqual(
      expect.objectContaining({ month: '2026-02', expenseCents: 10000 }),
    );
    expect(year.totals.expenseCents).toBe(130000);
    expect(year.byCategory).toEqual([
      { categoryId: 'home', name: 'Moradia', cents: 100000 },
      { categoryId: 'food', name: 'Mercado', cents: 30000 },
    ]);
  });
});

describe('list_entries', () => {
  it('lists the month with the installment and no real name', () => {
    const listed = readTool('list_entries', { month: '2026-03' }, context());
    expect(listed).toEqual({
      month: '2026-03',
      expenses: [
        expect.objectContaining({
          id: 'spent',
          cents: 30000,
          category: 'Mercado',
          spentBy: 'membro 1',
          installment: null,
        }),
        expect.objectContaining({
          id: 'sofa',
          cents: 10000,
          installment: '2/10',
        }),
      ],
      incomes: [
        {
          id: 'salary',
          name: 'Salário',
          amountCents: 500000,
          member: 'membro 2',
        },
      ],
    });
    expect(JSON.stringify(listed)).not.toMatch(/Paul|Chani/);
  });

  it('filters by kind, category and text', () => {
    const only = (input: object) =>
      readTool('list_entries', { month: '2026-03', ...input }, context()) as {
        expenses: { id: string }[];
        incomes: { id: string }[];
      };
    expect(only({ kind: 'income' }).expenses).toEqual([]);
    expect(only({ kind: 'expense' }).incomes).toEqual([]);
    expect(only({ categoryId: 'home' }).expenses.map(({ id }) => id)).toEqual([
      'sofa',
    ]);
    expect(only({ categoryId: 'home' }).incomes).toEqual([]);
    expect(only({ text: 'sofa' }).expenses.map(({ id }) => id)).toEqual([
      'sofa',
    ]);
  });
});

describe('the lists', () => {
  it('show the active categories with the limit in force', () => {
    const listed = readTool(
      'list_categories',
      {},
      context({
        categories: [
          budgetCategory(),
          budgetCategory({ id: 'old', name: 'Antiga', archived: true }),
        ],
        budgets: [budget()],
      }),
    );
    expect(listed).toEqual([
      {
        id: 'food',
        name: 'Mercado',
        limit: {
          id: 'budget',
          fixedCents: 80000,
          percentBps: 0,
          startMonth: '2026-03',
          endMonth: null,
        },
      },
    ]);
  });

  it('show goals still running and what each objective has saved', () => {
    const listed = readTool(
      'list_goals',
      {},
      context({
        goals: [goal(), goal({ id: 'done', endMonth: '2026-02' })],
        objectives: [
          {
            id: 'trip',
            name: 'Viagem',
            targetCents: 100000,
            featured: false,
            deleted: false,
          },
        ],
        deposits: [
          {
            id: 'd1',
            objectiveId: 'trip',
            month: '2026-03',
            amountCents: 25000,
            deleted: false,
          },
        ],
      }),
    ) as { goals: { id: string }[]; objectives: unknown[] };
    expect(listed.goals.map(({ id }) => id)).toEqual(['goal']);
    expect(listed.objectives).toEqual([
      {
        id: 'trip',
        name: 'Viagem',
        targetCents: 100000,
        savedCents: 25000,
        leftCents: 75000,
        deposits: [{ id: 'd1', month: '2026-03', amountCents: 25000 }],
      },
    ]);
  });
});
