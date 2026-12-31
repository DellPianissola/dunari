import type { Draft } from '@dunari/contracts/ledger';
import { budget, budgetCategory, spent } from '../../testing/budgets';
import { contribution, goal } from '../../testing/goals';
import type { SpaceData } from '../sync/spaceStore';
import { buildProposal, type ProposalContext } from './assistantProposal';
import { undoDrafts } from './assistantUndo';
import { formatCents } from './money';

const data = (over: Partial<SpaceData> = {}): SpaceData => ({
  categories: [budgetCategory()],
  paymentMethods: [],
  expenses: [spent()],
  incomes: [],
  goals: [goal()],
  contributions: [],
  budgets: [],
  objectives: [
    {
      id: 'trip',
      name: 'Viagem',
      targetCents: 100000,
      featured: true,
      deleted: false,
    },
  ],
  deposits: [],
  openingBalances: [],
  ...over,
});

function context(over: Partial<SpaceData> = {}): ProposalContext {
  let next = 0;
  return {
    data: data(over),
    members: [],
    today: new Date(2026, 2, 15),
    newId: () => `new-${(next += 1)}`,
  };
}

const propose = (changes: unknown[], ctx = context()) =>
  buildProposal({ summary: ' Proposta ', changes }, ctx);

const draftsOf = (changes: unknown[], ctx = context()): Draft[] => {
  const built = propose(changes, ctx);
  if ('problems' in built) throw new Error(built.problems.join('; '));
  return built.proposal.drafts;
};

const problemsOf = (changes: unknown[], ctx = context()): string[] => {
  const built = propose(changes, ctx);
  return 'problems' in built ? built.problems : [];
};

describe('buildProposal', () => {
  it('fills what the model left out of a new expense', () => {
    const built = propose([
      {
        action: 'create',
        type: 'expense',
        fields: {
          name: ' Pizza ',
          categoryId: 'food',
          startMonth: '2026-03',
          totalCents: 8000,
        },
      },
    ]);
    expect(built).toEqual({
      proposal: {
        summary: 'Criar 1',
        lines: [
          {
            action: 'create',
            type: 'expense',
            title: 'Pizza',
            detail: `${formatCents(8000)} · Mercado · Março 2026`,
          },
        ],
        drafts: [
          {
            type: 'expense.put',
            id: 'new-1',
            data: {
              name: 'Pizza',
              categoryId: 'food',
              spentById: null,
              startMonth: '2026-03',
              day: null,
              kind: 'ONE_OFF',
              totalCents: 8000,
              installments: null,
              firstInstallment: null,
              endMonth: null,
              paidWithId: null,
              afterClosing: false,
            },
          },
        ],
      },
    });
  });

  it('keeps what an edit did not mention', () => {
    const [draft] = draftsOf(
      [
        {
          action: 'update',
          type: 'expense',
          id: 'spent',
          fields: { totalCents: 45000 },
        },
      ],
      context({ expenses: [spent({ spentById: 'paul', day: 12 })] }),
    );
    expect(draft).toEqual({
      type: 'expense.put',
      id: 'spent',
      data: expect.objectContaining({
        name: 'Feira',
        totalCents: 45000,
        spentById: 'paul',
        day: 12,
      }) as object,
    });
  });

  it('splits a recurring expense when its price changes mid-way', () => {
    const drafts = draftsOf(
      [
        {
          action: 'update',
          type: 'expense',
          id: 'spent',
          fields: { totalCents: 9000 },
        },
      ],
      context({
        expenses: [spent({ kind: 'RECURRING', startMonth: '2026-01' })],
      }),
    );
    expect(drafts).toEqual([
      expect.objectContaining({
        id: 'spent',
        data: expect.objectContaining({ endMonth: '2026-02' }) as object,
      }),
      expect.objectContaining({
        id: 'new-1',
        data: expect.objectContaining({
          startMonth: '2026-03',
          totalCents: 9000,
        }) as object,
      }),
    ]);
  });

  it('builds the other kinds of row', () => {
    const drafts = draftsOf([
      {
        action: 'create',
        type: 'income',
        fields: { name: 'Freela', month: '2026-03', amountCents: 120000 },
      },
      {
        action: 'create',
        type: 'goal',
        fields: {
          name: 'Reserva nova',
          fixedCents: 0,
          percentBps: 1000,
          startMonth: '2026-04',
        },
      },
      {
        action: 'create',
        type: 'budget',
        fields: { categoryId: 'food', fixedCents: 60000, percentBps: 0 },
      },
      {
        action: 'create',
        type: 'objective',
        fields: { name: 'Carro', targetCents: 5000000 },
      },
      {
        action: 'create',
        type: 'deposit',
        fields: { objectiveId: 'trip', month: '2026-03', amountCents: 10000 },
      },
      { action: 'create', type: 'category', fields: { name: 'Pets' } },
    ]);
    expect(drafts.map((draft) => draft.type)).toEqual([
      'income.put',
      'goal.put',
      'budget.put',
      'objective.put',
      'deposit.put',
      'category.put',
    ]);
    expect(drafts[2]).toEqual(
      expect.objectContaining({
        data: expect.objectContaining({
          categoryId: 'food',
          startMonth: '2026-03',
        }) as object,
      }),
    );
  });

  it.each([
    [
      'a category that does not exist',
      { name: 'X', categoryId: 'nope', startMonth: '2026-03', totalCents: 100 },
    ],
    [
      'money that is not whole cents',
      {
        name: 'X',
        categoryId: 'food',
        startMonth: '2026-03',
        totalCents: 10.5,
      },
    ],
    [
      'a zero amount',
      { name: 'X', categoryId: 'food', startMonth: '2026-03', totalCents: 0 },
    ],
    [
      'a month in words',
      { name: 'X', categoryId: 'food', startMonth: 'março', totalCents: 100 },
    ],
    [
      'an empty name',
      { name: ' ', categoryId: 'food', startMonth: '2026-03', totalCents: 100 },
    ],
    [
      'installments without a count',
      {
        name: 'X',
        categoryId: 'food',
        startMonth: '2026-03',
        totalCents: 100,
        kind: 'INSTALLMENT',
      },
    ],
  ])('refuses %s', (_, fields) => {
    expect(
      problemsOf([{ action: 'create', type: 'expense', fields }]),
    ).toHaveLength(1);
  });

  it('deletes a row by id and says what goes away', () => {
    const built = propose([{ action: 'delete', type: 'expense', id: 'spent' }]);
    expect(built).toEqual({
      proposal: {
        summary: 'Excluir 1',
        lines: [
          expect.objectContaining({
            action: 'delete',
            type: 'expense',
            title: 'Feira',
          }),
        ],
        drafts: [{ type: 'expense.delete', id: 'spent' }],
      },
    });
  });

  it('takes the children along when a goal or an objective goes', () => {
    const ctx = context({
      contributions: [
        contribution(),
        contribution({ id: 'other', goalId: 'elsewhere' }),
      ],
      deposits: [
        {
          id: 'd1',
          objectiveId: 'trip',
          month: '2026-03',
          amountCents: 5,
          deleted: false,
        },
      ],
    });
    expect(
      draftsOf(
        [
          { action: 'delete', type: 'goal', id: 'goal' },
          { action: 'delete', type: 'objective', id: 'trip' },
        ],
        ctx,
      ),
    ).toEqual([
      { type: 'contribution.delete', id: 'c1' },
      { type: 'goal.delete', id: 'goal' },
      { type: 'deposit.delete', id: 'd1' },
      { type: 'objective.delete', id: 'trip' },
    ]);
  });

  it('writes the summary itself, whatever the model called it', () => {
    const built = buildProposal(
      {
        summary: 'Só organizando as categorias',
        changes: [
          { action: 'delete', type: 'expense', id: 'spent' },
          { action: 'create', type: 'category', fields: { name: 'Pets' } },
        ],
      },
      context(),
    );
    expect('proposal' in built && built.proposal.summary).toBe(
      'Criar 1 · Excluir 1',
    );
  });

  it('warns that a recurring expense goes away in every month', () => {
    const built = propose(
      [{ action: 'delete', type: 'expense', id: 'spent' }],
      context({ expenses: [spent({ kind: 'RECURRING' })] }),
    );
    expect('proposal' in built && built.proposal.lines[0].detail).toContain(
      'todos os meses',
    );
  });

  it('holds a category name to the length the app accepts', () => {
    expect(
      problemsOf([
        {
          action: 'create',
          type: 'category',
          fields: { name: 'a'.repeat(41) },
        },
      ]),
    ).toHaveLength(1);
  });

  it('caps how much one proposal can delete or change', () => {
    const many = (count: number, action: string) =>
      Array.from({ length: count }, () => ({
        action,
        type: 'expense',
        id: 'spent',
        fields: { totalCents: 100 },
      }));
    expect(problemsOf(many(11, 'delete'))).toEqual([
      expect.stringContaining('10 exclusões'),
    ]);
    expect(problemsOf(many(31, 'update'))).toEqual([
      expect.stringContaining('30 mudanças'),
    ]);
  });

  it.each([
    ['a day outside the month', { day: 40 }],
    ['half a day', { day: 1.5 }],
    ['an end before the start', { kind: 'RECURRING', endMonth: '2026-01' }],
  ])('refuses %s', (_, fields) => {
    expect(
      problemsOf([
        {
          action: 'create',
          type: 'expense',
          fields: {
            name: 'X',
            categoryId: 'food',
            startMonth: '2026-03',
            totalCents: 100,
            ...fields,
          },
        },
      ]),
    ).toHaveLength(1);
  });

  it('refuses what it cannot do, and names the change', () => {
    expect(
      problemsOf([
        { action: 'delete', type: 'category', id: 'food' },
        { action: 'update', type: 'expense', id: 'ghost', fields: {} },
        {
          action: 'update',
          type: 'category',
          id: 'food',
          fields: { name: 'Y' },
        },
        { action: 'create', type: 'category', fields: { name: 'mercado' } },
        { action: 'create', type: 'opening', fields: {} },
      ]).map((problem) => problem.slice(0, 10)),
    ).toEqual([
      'Mudança 1:',
      'Mudança 2:',
      'Mudança 3:',
      'Mudança 4:',
      'Mudança 5:',
    ]);
    expect(problemsOf([])).toHaveLength(1);
  });

  it('proposes nothing when one change is wrong', () => {
    const built = propose([
      {
        action: 'create',
        type: 'objective',
        fields: { name: 'Carro', targetCents: 100 },
      },
      { action: 'create', type: 'objective', fields: { name: 'Casa' } },
    ]);
    expect(built).toEqual({ problems: [expect.stringContaining('Mudança 2')] });
  });
});

describe('undoDrafts', () => {
  const newId = () => 'restored';

  it('deletes what was created and restores what was edited', () => {
    const before = data({ expenses: [spent({ day: 12 })] });
    const undo = undoDrafts(
      [
        {
          type: 'income.put',
          id: 'new-income',
          data: {
            name: 'Freela',
            month: '2026-03',
            amountCents: 1,
            memberId: null,
          },
        },
        {
          type: 'expense.put',
          id: 'spent',
          data: { ...spent(), totalCents: 1 },
        },
      ],
      before,
      newId,
    );
    const { id: _id, deleted: _deleted, ...original } = spent({ day: 12 });
    expect(undo).toEqual([
      { type: 'expense.put', id: 'spent', data: original },
      { type: 'income.delete', id: 'new-income' },
    ]);
  });

  it('brings a deleted row back under a new id', () => {
    const undo = undoDrafts(
      [{ type: 'budget.delete', id: 'budget' }],
      data({ budgets: [budget()] }),
      newId,
    );
    const { id: _id, deleted: _deleted, ...original } = budget();
    expect(undo).toEqual([
      { type: 'budget.put', id: 'restored', data: original },
    ]);
  });

  it('points restored children at the new id of their parent', () => {
    let next = 0;
    const undo = undoDrafts(
      [
        { type: 'deposit.delete', id: 'd1' },
        { type: 'objective.delete', id: 'trip' },
      ],
      data({
        deposits: [
          {
            id: 'd1',
            objectiveId: 'trip',
            month: '2026-03',
            amountCents: 5,
            deleted: false,
          },
        ],
      }),
      () => `again-${(next += 1)}`,
    );
    expect(undo).toEqual([
      expect.objectContaining({ type: 'objective.put', id: 'again-2' }),
      {
        type: 'deposit.put',
        id: 'again-1',
        data: { objectiveId: 'again-2', month: '2026-03', amountCents: 5 },
      },
    ]);
  });

  it('archives a category it cannot delete', () => {
    const created: Draft = {
      type: 'category.put',
      id: 'pets',
      data: { name: 'Pets', color: 'sage', icon: 'dots', archived: false },
    };
    expect(undoDrafts([created], data(), newId)).toEqual([
      { ...created, data: { ...created.data, archived: true } },
    ]);
  });

  it('undoes a row once when two drafts touch it', () => {
    const undo = undoDrafts(
      [
        {
          type: 'goal.put',
          id: 'goal',
          data: { ...goal(), endMonth: '2026-02' },
        },
        { type: 'goal.put', id: 'goal', data: { ...goal(), name: 'Outra' } },
      ],
      data(),
      newId,
    );
    expect(undo).toHaveLength(1);
  });
});
