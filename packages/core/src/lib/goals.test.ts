import type {
  ContributionView,
  GoalView,
  IncomeView,
} from '@dunari/contracts/ledger';
import {
  buildGoal,
  doneChange,
  emptyGoalForm,
  goalActiveIn,
  goalDoneDrafts,
  goalEndDrafts,
  goalFormOf,
  goalRule,
  goalTargetCents,
  goalsCaption,
  goalsOfMonth,
  goalTotals,
  leftAfterGoals,
  goalSaveDrafts,
  monthGoals,
  percentLabel,
  yearGoals,
} from './goals';

const goal = (over: Partial<GoalView> = {}): GoalView => ({
  id: 'goal',
  name: 'Reserva',
  fixedCents: 50000,
  percentBps: 0,
  startMonth: '2026-03',
  endMonth: null,
  deleted: false,
  ...over,
});

const income = (
  month: string,
  amountCents: number,
  id = month,
): IncomeView => ({
  id,
  name: 'Salário',
  month,
  amountCents,
  memberId: null,
  deleted: false,
});

const contribution = (
  over: Partial<ContributionView> = {},
): ContributionView => ({
  id: 'c1',
  goalId: 'goal',
  month: '2026-03',
  amountCents: 20000,
  deleted: false,
  ...over,
});

let ids = 0;
const newId = () => `new-${(ids += 1)}`;
beforeEach(() => {
  ids = 0;
});

describe('goalActiveIn', () => {
  it('runs from the first month to the last, both included', () => {
    const closed = goal({ endMonth: '2026-05' });
    expect(goalActiveIn(closed, '2026-02')).toBe(false);
    expect(goalActiveIn(closed, '2026-03')).toBe(true);
    expect(goalActiveIn(closed, '2026-05')).toBe(true);
    expect(goalActiveIn(closed, '2026-06')).toBe(false);
    expect(goalActiveIn(goal(), '2031-01')).toBe(true);
    expect(goalActiveIn(goal({ deleted: true }), '2026-03')).toBe(false);
  });
});

describe('goalTargetCents', () => {
  it('adds the fixed part to the share of what came in', () => {
    expect(goalTargetCents({ fixedCents: 50000, percentBps: 0 }, 999)).toBe(
      50000,
    );
    expect(goalTargetCents({ fixedCents: 0, percentBps: 1000 }, 650000)).toBe(
      65000,
    );
    expect(
      goalTargetCents({ fixedCents: 10000, percentBps: 1250 }, 400000),
    ).toBe(60000);
  });

  it('rounds the share to the nearest cent without floating point', () => {
    expect(goalTargetCents({ fixedCents: 0, percentBps: 3333 }, 100)).toBe(33);
    expect(goalTargetCents({ fixedCents: 0, percentBps: 5000 }, 1)).toBe(1);
    expect(goalTargetCents({ fixedCents: 0, percentBps: 4999 }, 1)).toBe(0);
    expect(goalTargetCents({ fixedCents: 0, percentBps: 10000 }, 0)).toBe(0);
  });
});

describe('monthGoals', () => {
  const goals = [
    goal(),
    goal({
      id: 'invest',
      name: 'Ações',
      fixedCents: 0,
      percentBps: 2000,
    }),
    goal({ id: 'later', startMonth: '2026-04' }),
  ];
  const incomes = [income('2026-03', 500000), income('2026-03', 100000, 'x')];

  it('lists what is active with target, done and what is left', () => {
    const rows = monthGoals(
      goals,
      [
        contribution(),
        contribution({ id: 'c2', amountCents: 10000 }),
        contribution({ id: 'c3', month: '2026-04' }),
        contribution({ id: 'c4', deleted: true }),
      ],
      incomes,
      '2026-03',
    );

    expect(rows.map((row) => row.goal.id)).toEqual(['invest', 'goal']);
    expect(rows[0]).toMatchObject({
      targetCents: 120000,
      doneCents: 0,
      remainingCents: 120000,
      percent: 0,
      met: false,
    });
    expect(rows[1]).toMatchObject({
      targetCents: 50000,
      doneCents: 30000,
      remainingCents: 20000,
      percent: 60,
      met: false,
    });
    expect(rows[1].contributions.map((item) => item.id)).toEqual(['c1', 'c2']);
  });

  it('caps the coverage at 100 and says when the goal is met', () => {
    const [row] = monthGoals(
      [goal()],
      [contribution({ amountCents: 70000 })],
      [],
      '2026-03',
    );
    expect(row).toMatchObject({ percent: 100, met: true, remainingCents: 0 });
  });

  it('is not met while a share of nothing is nothing', () => {
    const [row] = monthGoals(
      [goal({ fixedCents: 0, percentBps: 1000 })],
      [],
      [],
      '2026-03',
    );
    expect(row).toMatchObject({ targetCents: 0, percent: 0, met: false });
  });
});

describe('leftAfterGoals', () => {
  const rows = monthGoals(
    [goal(), goal({ id: 'invest', fixedCents: 100000 })],
    [contribution({ amountCents: 50000 })],
    [],
    '2026-03',
  );

  it('takes what was planned, not what was set aside, from the balance', () => {
    expect(leftAfterGoals(400000, rows)).toBe(250000);
    expect(leftAfterGoals(100000, rows)).toBe(-50000);
    expect(leftAfterGoals(100000, [])).toBe(100000);
  });

  it('says how much the goals of the month take', () => {
    expect(goalsCaption(rows)).toBe('R$ 1.500,00 em 2 metas');
    expect(goalsCaption(rows.slice(0, 1))).toBe('R$ 500,00 em 1 meta');
    expect(goalsCaption([])).toBe('Nenhuma meta neste mês');
  });
});

describe('goalTotals', () => {
  const rows = monthGoals(
    [goal(), goal({ id: 'invest', fixedCents: 100000 })],
    [contribution({ amountCents: 50000 })],
    [],
    '2026-03',
  );

  it('adds up every goal of the month', () => {
    expect(goalTotals(rows)).toEqual({
      plannedCents: 150000,
      doneCents: 50000,
      remainingCents: 100000,
      percent: 33,
    });
    expect(goalTotals([])).toMatchObject({ plannedCents: 0, percent: 0 });
  });

  it('does not let one goal saved beyond its value cover another', () => {
    const uneven = monthGoals(
      [goal(), goal({ id: 'invest' })],
      [contribution({ amountCents: 120000 })],
      [],
      '2026-03',
    );
    expect(goalTotals(uneven)).toEqual({
      plannedCents: 100000,
      doneCents: 120000,
      remainingCents: 50000,
      percent: 50,
    });
  });
});

describe('yearGoals', () => {
  it('gives the twelve months, empty before the goal starts', () => {
    const rows = yearGoals([goal()], [contribution()], [], 2026);
    expect(rows).toHaveLength(12);
    expect(rows[1]).toMatchObject({ month: '2026-02', plannedCents: 0 });
    expect(rows[2]).toMatchObject({
      month: '2026-03',
      plannedCents: 50000,
      doneCents: 20000,
    });
  });
});

describe('labels', () => {
  it('writes the percentage the way it was typed', () => {
    expect(percentLabel(1000)).toBe('10%');
    expect(percentLabel(1250)).toBe('12,5%');
    expect(percentLabel(1205)).toBe('12,05%');
  });

  it('describes the rule of a goal', () => {
    expect(goalRule({ fixedCents: 50000, percentBps: 0 })).toBe('R$ 500,00');
    expect(goalRule({ fixedCents: 0, percentBps: 1000 })).toBe(
      '10% das entradas',
    );
    expect(goalRule({ fixedCents: 50000, percentBps: 1000 })).toBe(
      'R$ 500,00 + 10% das entradas',
    );
  });
});

describe('buildGoal', () => {
  const filled = { ...emptyGoalForm(), name: ' Reserva ' };

  it('takes a fixed value, a share, or both', () => {
    expect(buildGoal({ ...filled, fixed: '500' }, '2026-03')).toEqual({
      fields: {
        name: 'Reserva',
        fixedCents: 50000,
        percentBps: 0,
        startMonth: '2026-03',
        endMonth: null,
      },
    });
    expect(buildGoal({ ...filled, percent: '12,5' }, '2026-03')).toMatchObject({
      fields: { fixedCents: 0, percentBps: 1250 },
    });
    expect(
      buildGoal({ ...filled, fixed: '1.000,00', percent: '10%' }, '2026-03'),
    ).toMatchObject({ fields: { fixedCents: 100000, percentBps: 1000 } });
  });

  it.each([
    [{ name: '' }, 'Informe o nome'],
    [{ name: 'x'.repeat(81), fixed: '1' }, 'Nome com até 80 caracteres'],
    [{}, 'Informe quanto por mês'],
    [{ fixed: 'abc' }, 'Valor fixo inválido'],
    [{ percent: '0' }, 'Parte das entradas entre 0,01 e 100'],
    [{ percent: '100,01' }, 'Parte das entradas entre 0,01 e 100'],
    [{ percent: '1,234' }, 'Parte das entradas entre 0,01 e 100'],
  ])('says what is missing in %j', (patch, missing) => {
    expect(buildGoal({ ...filled, ...patch }, '2026-03')).toEqual({ missing });
  });

  it('keeps the months of the goal being edited', () => {
    const original = goal({ endMonth: '2026-09' });
    expect(buildGoal(goalFormOf(original), '2026-06', original)).toMatchObject({
      fields: { startMonth: '2026-03', endMonth: '2026-09' },
    });
  });

  it('reads a goal back into the form', () => {
    expect(goalFormOf(goal({ fixedCents: 0, percentBps: 1250 }))).toEqual({
      name: 'Reserva',
      fixed: '',
      percent: '12,5',
    });
    expect(goalFormOf(goal())).toMatchObject({ fixed: '500,00', percent: '' });
  });
});

describe('goalSaveDrafts', () => {
  const { id: _id, deleted: _deleted, ...kept } = goal();
  const changed = { ...kept, fixedCents: 80000 };

  it('creates a goal under a new id', () => {
    expect(goalSaveDrafts(null, changed, '2026-03', [], newId)).toEqual([
      { type: 'goal.put', id: 'new-1', data: changed },
    ]);
  });

  it('starts a new value from this month on and keeps the past', () => {
    expect(goalSaveDrafts(goal(), changed, '2026-06', [], newId)).toEqual([
      { type: 'goal.put', id: 'goal', data: { ...kept, endMonth: '2026-05' } },
      {
        type: 'goal.put',
        id: 'new-1',
        data: { ...changed, startMonth: '2026-06' },
      },
    ]);
  });

  it('carries what was set aside from this month on to the new value', () => {
    const drafts = goalSaveDrafts(
      goal(),
      changed,
      '2026-06',
      [
        contribution({ id: 'past', month: '2026-05' }),
        contribution({ id: 'now', month: '2026-06', amountCents: 30000 }),
        contribution({ id: 'later', month: '2026-07' }),
        contribution({ id: 'gone', month: '2026-06', deleted: true }),
        contribution({ id: 'other', month: '2026-06', goalId: 'x' }),
      ],
      newId,
    );
    expect(drafts.slice(2)).toEqual([
      {
        type: 'contribution.put',
        id: 'now',
        data: { goalId: 'new-1', month: '2026-06', amountCents: 30000 },
      },
      {
        type: 'contribution.put',
        id: 'later',
        data: { goalId: 'new-1', month: '2026-07', amountCents: 20000 },
      },
    ]);
  });

  it('rewrites in place in the month the goal started', () => {
    expect(goalSaveDrafts(goal(), changed, '2026-03', [], newId)).toEqual([
      { type: 'goal.put', id: 'goal', data: changed },
    ]);
  });

  it('rewrites in place when only the name changes', () => {
    const renamed = { ...kept, name: 'Colchão' };
    expect(goalSaveDrafts(goal(), renamed, '2026-06', [], newId)).toEqual([
      { type: 'goal.put', id: 'goal', data: renamed },
    ]);
  });

  it('does not reopen a goal that already ended', () => {
    const ended = goal({ endMonth: '2026-05' });
    const fields = { ...changed, endMonth: '2026-05' };
    expect(goalSaveDrafts(ended, fields, '2026-08', [], newId)).toEqual([
      { type: 'goal.put', id: 'goal', data: fields },
    ]);
  });
});

describe('goalEndDrafts', () => {
  it('closes the goal on the month before when it has a past', () => {
    expect(goalEndDrafts(goal(), [], '2026-06')).toEqual([
      {
        type: 'goal.put',
        id: 'goal',
        data: expect.objectContaining({ endMonth: '2026-05' }),
      },
    ]);
  });

  it('takes back what was set aside from the closing month on', () => {
    const drafts = goalEndDrafts(
      goal(),
      [
        contribution({ id: 'past', month: '2026-05' }),
        contribution({ id: 'now', month: '2026-06' }),
        contribution({ id: 'later', month: '2026-07' }),
      ],
      '2026-06',
    );
    expect(drafts.slice(0, -1)).toEqual([
      { type: 'contribution.delete', id: 'now' },
      { type: 'contribution.delete', id: 'later' },
    ]);
  });

  it('removes a goal that started this month, with what was put in it', () => {
    expect(
      goalEndDrafts(
        goal(),
        [
          contribution(),
          contribution({ id: 'other', goalId: 'x' }),
          contribution({ id: 'gone', deleted: true }),
        ],
        '2026-03',
      ),
    ).toEqual([
      { type: 'contribution.delete', id: 'c1' },
      { type: 'goal.delete', id: 'goal' },
    ]);
  });

  it('removes a goal ended before it started', () => {
    expect(goalEndDrafts(goal(), [contribution()], '2026-01')).toEqual([
      { type: 'contribution.delete', id: 'c1' },
      { type: 'goal.delete', id: 'goal' },
    ]);
  });
});

describe('goalDoneDrafts', () => {
  it('creates the amount of the month', () => {
    expect(goalDoneDrafts('goal', [], '2026-03', 30000, newId)).toEqual([
      {
        type: 'contribution.put',
        id: 'new-1',
        data: { goalId: 'goal', month: '2026-03', amountCents: 30000 },
      },
    ]);
  });

  it('rewrites the one it has and folds the extras into it', () => {
    expect(
      goalDoneDrafts(
        'goal',
        [
          contribution(),
          contribution({ id: 'c2' }),
          contribution({ id: 'april', month: '2026-04' }),
          contribution({ id: 'other', goalId: 'x' }),
        ],
        '2026-03',
        45000,
        newId,
      ),
    ).toEqual([
      { type: 'contribution.delete', id: 'c2' },
      {
        type: 'contribution.put',
        id: 'c1',
        data: { goalId: 'goal', month: '2026-03', amountCents: 45000 },
      },
    ]);
  });

  it('removes everything when the amount goes to zero', () => {
    expect(
      goalDoneDrafts('goal', [contribution()], '2026-03', 0, newId),
    ).toEqual([{ type: 'contribution.delete', id: 'c1' }]);
  });
});

describe('doneChange', () => {
  it('reads an empty field and a zero as nothing put aside', () => {
    expect(doneChange('', 30000)).toEqual({ cents: 0 });
    expect(doneChange('0,00', 30000)).toEqual({ cents: 0 });
    expect(doneChange('150,5', 30000)).toEqual({ cents: 15050 });
  });

  it('changes nothing when the amount is the one already saved', () => {
    expect(doneChange('300,00', 30000)).toBeNull();
    expect(doneChange('', 0)).toBeNull();
  });

  it('refuses what is not an amount', () => {
    expect(doneChange('abc', 30000)).toEqual({ invalid: true });
    expect(doneChange('99.999.999,99', 30000)).toEqual({ invalid: true });
  });
});

describe('goalsOfMonth', () => {
  const ledger = {
    goals: [goal({ percentBps: 1000 })],
    contributions: [contribution({ amountCents: 20000 })],
    incomes: [
      {
        id: 'income',
        name: 'Salário',
        month: '2026-03',
        amountCents: 400000,
        memberId: null,
        deleted: false,
      },
    ],
    expenses: [],
  };

  it('puts the goals of the month beside what is left of the balance', () => {
    const view = goalsOfMonth(ledger, '2026-03');

    expect(view.rows.map((row) => row.targetCents)).toEqual([90000]);
    expect(view.totals.doneCents).toBe(20000);
    expect(view.incomeCents).toBe(400000);
    expect(view.leftCents).toBe(310000);
  });

  it('leaves the whole balance in a month without goals', () => {
    const view = goalsOfMonth(ledger, '2026-02');

    expect(view.rows).toEqual([]);
    expect(view.leftCents).toBe(0);
  });
});
