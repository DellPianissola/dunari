import { contribution, goal } from '../../testing/goals';
import type { GoalView, IncomeView } from '@dunari/contracts/ledger';
import {
  buildGoal,
  doneChange,
  emptyGoalForm,
  goalActiveIn,
  goalCaption,
  goalFormOf,
  goalLabels,
  goalRule,
  goalTargetCents,
  goalsCaption,
  goalsOfMonth,
  goalTotals,
  leftAfterGoals,
  monthGoals,
  percentLabel,
  repeatOptions,
  untilOptions,
  yearGoals,
} from './goals';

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

  it('takes what was planned from the balance, saved or not', () => {
    expect(leftAfterGoals(400000, rows)).toBe(250000);
    expect(leftAfterGoals(10000, rows)).toBe(-140000);
    expect(leftAfterGoals(100000, [])).toBe(100000);
  });

  it('takes what was saved when it went past the plan', () => {
    const over = monthGoals(
      [goal({ id: 'invest', fixedCents: 100000 })],
      [contribution({ goalId: 'invest', amountCents: 130000 })],
      [],
      '2026-03',
    );
    expect(leftAfterGoals(400000, over)).toBe(270000);
  });

  it('says how much the goals of the month take', () => {
    expect(goalsCaption(rows)).toBe('R$\u00a01.500,00 reservados para 2 metas');
    expect(goalsCaption(rows.slice(0, 1))).toBe(
      'R$\u00a0500,00 reservados para 1 meta',
    );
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
    expect(goalRule({ fixedCents: 50000, percentBps: 0 })).toBe(
      'R$\u00a0500,00',
    );
    expect(goalRule({ fixedCents: 0, percentBps: 1000 })).toBe(
      '10% das entradas',
    );
    expect(goalRule({ fixedCents: 50000, percentBps: 1000 })).toBe(
      'R$\u00a0500,00 + 10% das entradas',
    );
  });
});

describe('goalCaption', () => {
  it('says for how long the goal is worth, and the share when there is one', () => {
    expect(goalCaption(goal())).toBe('Todo mês');
    expect(goalCaption(goal({ endMonth: '2026-03' }))).toBe('Só em março');
    expect(goalCaption(goal({ endMonth: '2027-02' }))).toBe(
      'Até fevereiro de 2027',
    );
    expect(goalCaption(goal({ fixedCents: 0, percentBps: 1000 }))).toBe(
      '10% das entradas · Todo mês',
    );
  });
});

describe('buildGoal', () => {
  const filled = { ...emptyGoalForm('2026-03'), name: ' Reserva ' };

  it('takes a fixed value, a share, or both', () => {
    expect(buildGoal({ ...filled, fixed: '500' }, '2026-03')).toEqual({
      fields: {
        name: 'Reserva',
        fixedCents: 50000,
        percentBps: 0,
        startMonth: '2026-03',
        endMonth: '2026-03',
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
    expect(
      buildGoal(goalFormOf(original, '2026-06'), '2026-06', original),
    ).toMatchObject({
      fields: { startMonth: '2026-03', endMonth: '2026-09' },
    });
  });

  it('reads a goal back into the form', () => {
    expect(
      goalFormOf(goal({ fixedCents: 0, percentBps: 1250 }), '2026-03'),
    ).toEqual({
      name: 'Reserva',
      fixed: '',
      percent: '12,5',
      repeat: 'ALWAYS',
      until: '2026-04',
    });
    expect(goalFormOf(goal({ endMonth: '2026-03' }), '2026-03')).toMatchObject({
      fixed: '500,00',
      percent: '',
      repeat: 'ONCE',
    });
    expect(goalFormOf(goal({ endMonth: '2026-08' }), '2026-03')).toMatchObject({
      repeat: 'UNTIL',
      until: '2026-08',
    });
  });

  it('is worth this month alone, up to a month, or every month', () => {
    const asked = { ...filled, fixed: '500' };
    expect(
      buildGoal({ ...asked, repeat: 'UNTIL', until: '2026-08' }, '2026-03'),
    ).toMatchObject({ fields: { endMonth: '2026-08' } });
    expect(buildGoal({ ...asked, repeat: 'ALWAYS' }, '2026-03')).toMatchObject({
      fields: { endMonth: null },
    });
  });
});

describe('repeat choices', () => {
  it('says that a running goal keeps the months before this one', () => {
    const first = (original: GoalView | null, month: string) =>
      repeatOptions(month, original)[0].label;
    expect(first(null, '2026-03')).toBe('Só este mês');
    expect(first(goal(), '2026-03')).toBe('Só este mês');
    expect(first(goal(), '2026-06')).toBe('Até este mês');
  });

  it('offers the months ahead and keeps a chosen one beyond them', () => {
    const near = untilOptions('2026-12', '2027-01');
    expect(near).toHaveLength(24);
    expect(near[0]).toEqual({ value: '2027-01', label: 'Janeiro 2027' });
    expect(untilOptions('2026-12', '2031-01').at(-1)?.value).toBe('2031-01');
    expect(untilOptions('2199-11', '2199-12')).toHaveLength(1);
  });

  it('says that only the month on screen changes', () => {
    expect(goalLabels(false, '2026-06').remove).toBe('Encerrar meta');
    expect(goalLabels(true, '2026-06')).toMatchObject({
      remove: 'Tirar deste mês',
      removeHint: expect.stringContaining('só de junho 2026'),
    });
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
