import budgets from '../../../../shared/budgets.json';
import shares from '../../../../shared/income-share.json';
import categories from '../../../../shared/categories.json';
import goals from '../../../../shared/goals.json';
import limits from '../../../../shared/ledger.json';
import methods from '../../../../shared/payment-methods.json';
import {
  budgetFields,
  categoryFields,
  contributionFields,
  depositFields,
  expenseFields,
  goalFields,
  incomeFields,
  objectiveFields,
  openingFields,
  paymentMethodFields,
  putBudget,
  putCategory,
  putContribution,
  putDeposit,
  putExpense,
  putGoal,
  putIncome,
  putObjective,
  putOpening,
  remove,
} from '../../../test/ledger-fixtures';
import { YEAR_RANGE } from '../../common/month';
import {
  budgetViolation,
  categoryViolation,
  contributionViolation,
  depositViolation,
  type ExpenseFields,
  expenseViolation,
  GOAL_LIMITS,
  goalCoversMonth,
  goalViolation,
  incomeViolation,
  LEDGER_LIMITS,
  MAX_OPERATIONS,
  objectiveViolation,
  openingViolation,
  addsShare,
  overShare,
  parseOperation,
  PAYMENT_METHOD_LIMITS,
  paymentMethodViolation,
  sharePeakBps,
  spansOverlap,
} from './operations';

const ID = '0d0e7f4a-6a0e-4a53-9a3e-0f2f3d6f8a11';

const expense = (
  over: Partial<ExpenseFields> = {},
): Record<string, unknown> => ({
  ...expenseFields(over),
});

const REFUSED: [string, Partial<ExpenseFields>][] = [
  ['a blank name', { name: '  ' }],
  ['a name above the ceiling', { name: 'x'.repeat(limits.nameMaxLength + 1) }],
  ['a null byte in the name', { name: 'Alu\u0000guel' }],
  ['a line break in the name', { name: 'Alu\nguel' }],
  ['zero cents', { totalCents: 0 }],
  ['fractional cents', { totalCents: 10.5 }],
  ['cents above the ceiling', { totalCents: limits.maxCents + 1 }],
  ['a month out of range', { startMonth: '2026-13' }],
  ['year zero', { startMonth: '0000-01' }],
  ['a year past the range', { startMonth: `${YEAR_RANGE.max + 1}-01` }],
  ['day zero', { day: 0 }],
  ['day 32', { day: 32 }],
  ['one-off with installments', { installments: 3, firstInstallment: 1 }],
  [
    'one installment',
    { kind: 'INSTALLMENT', installments: 1, firstInstallment: 1 },
  ],
  [
    '25 installments',
    { kind: 'INSTALLMENT', installments: 25, firstInstallment: 1 },
  ],
  [
    'a first installment past the last',
    { kind: 'INSTALLMENT', installments: 3, firstInstallment: 4 },
  ],
  [
    'fewer cents than installments',
    {
      kind: 'INSTALLMENT',
      installments: 12,
      firstInstallment: 1,
      totalCents: 11,
    },
  ],
  [
    'recurring that ends before it starts',
    { kind: 'RECURRING', endMonth: '2026-11' },
  ],
  [
    'recurring that ends past the range',
    { kind: 'RECURRING', endMonth: `${YEAR_RANGE.max + 1}-01` },
  ],
  [
    'recurring with installments',
    { kind: 'RECURRING', installments: 2, firstInstallment: 1 },
  ],
  ['an unknown kind', { kind: 'WEEKLY' as never }],
];

describe('ledger limits', () => {
  it('match the shared contract', () => {
    expect(LEDGER_LIMITS).toEqual(limits);
    expect(PAYMENT_METHOD_LIMITS).toEqual({
      nameMaxLength: methods.nameMaxLength,
      closingDay: methods.closingDay,
    });
    expect(MAX_OPERATIONS).toBe(limits.maxOperations);
    expect(GOAL_LIMITS).toEqual(goals);
  });
});

describe('expenseViolation', () => {
  it('accepts the three kinds', () => {
    const installment = expense({
      kind: 'INSTALLMENT',
      installments: 10,
      firstInstallment: 3,
    });
    expect(expenseViolation(expense())).toBeNull();
    expect(expenseViolation(installment)).toBeNull();
    expect(expenseViolation(expense({ kind: 'RECURRING' }))).toBeNull();
    expect(
      expenseViolation(expense({ kind: 'RECURRING', endMonth: '2027-03' })),
    ).toBeNull();
  });

  it('accepts one cent per installment', () => {
    const tight = {
      kind: 'INSTALLMENT',
      installments: 12,
      firstInstallment: 1,
    };
    expect(
      expenseViolation(expense({ ...tight, totalCents: 12 } as never)),
    ).toBeNull();
  });

  it.each(REFUSED)('refuses %s', (_, over) => {
    expect(expenseViolation(expense(over))).not.toBeNull();
  });
});

describe('incomeViolation', () => {
  it('accepts a plain income', () => {
    expect(incomeViolation({ ...incomeFields() })).toBeNull();
  });

  it.each([
    { amountCents: -1 },
    { month: 'dezembro' },
    { month: '0000-12' },
    { name: '' },
    { name: 'Sal\u0000ário' },
    { memberId: 'x' },
  ])('refuses %p', (over) => {
    expect(incomeViolation({ ...incomeFields(), ...over })).not.toBeNull();
  });
});

describe('goalViolation', () => {
  it('accepts a fixed value, a share of the incomes, or both', () => {
    expect(goalViolation({ ...goalFields() })).toBeNull();
    expect(goalViolation({ ...goalFields({ percentBps: 0 }) })).toBeNull();
    expect(
      goalViolation({
        ...goalFields({ fixedCents: 0, percentBps: goals.maxPercentBps }),
      }),
    ).toBeNull();
    expect(
      goalViolation({
        ...goalFields({ endMonth: '2027-01' }),
      }),
    ).toBeNull();
  });

  it.each([
    { name: ' ' },
    { name: 'x'.repeat(limits.nameMaxLength + 1) },
    { fixedCents: -1 },
    { fixedCents: 1.5 },
    { fixedCents: limits.maxCents + 1 },
    { percentBps: goals.maxPercentBps + 1 },
    { percentBps: 12.5 },
    { percentBps: -1 },
    { fixedCents: 0, percentBps: 0 },
    { startMonth: '2026-13' },
    { endMonth: '2026-11' },
    { endMonth: undefined },
  ])('refuses %p', (over) => {
    expect(goalViolation({ ...goalFields(), ...over })).not.toBeNull();
  });
});

describe('goalCoversMonth', () => {
  const open = { startMonth: '2026-12', endMonth: null };
  const closed = { startMonth: '2026-12', endMonth: '2027-02' };

  it.each([
    [open, '2026-12'],
    [open, '2199-12'],
    [closed, '2027-01'],
    [closed, '2027-02'],
  ])('%j covers %s', (goal, month) => {
    expect(goalCoversMonth(goal, month)).toBe(true);
  });

  it.each([
    [open, '2026-11'],
    [closed, '2026-11'],
    [closed, '2027-03'],
  ])('%j does not cover %s', (goal, month) => {
    expect(goalCoversMonth(goal, month)).toBe(false);
  });
});

describe('spansOverlap (shared/budgets.json)', () => {
  const span = ([startMonth, endMonth]: (string | null)[]) => ({
    startMonth: startMonth as string,
    endMonth,
  });

  it.each(budgets.overlap)('$a and $b: $overlaps', ({ a, b, overlaps }) => {
    expect(spansOverlap(span(a), span(b))).toBe(overlaps);
    expect(spansOverlap(span(b), span(a))).toBe(overlaps);
  });
});

describe('sharePeakBps (shared/income-share.json)', () => {
  const span = ([startMonth, endMonth]: (string | null)[]) => ({
    startMonth: startMonth as string,
    endMonth,
  });

  it.each(shares.peak)('$span: $peakBps', (item) => {
    const others = item.others.map((other) => ({
      ...span(other.span),
      percentBps: other.percentBps,
    }));
    expect(sharePeakBps(span(item.span), others)).toBe(item.peakBps);
  });

  it('refuses a share that takes the incomes past the whole', () => {
    const taken = [{ startMonth: '2026-01', endMonth: null, percentBps: 9000 }];
    const asks = (percentBps: number) => ({
      startMonth: '2026-03',
      endMonth: null,
      percentBps,
    });
    expect(overShare(asks(1000), taken)).toBe(false);
    expect(overShare(asks(1001), taken)).toBe(true);
  });

  it('counts only a share that grows in size or in months', () => {
    const stored = {
      startMonth: '2026-03',
      endMonth: '2026-08',
      percentBps: 4000,
    };
    expect(addsShare({ ...stored, percentBps: 0 }, null)).toBe(false);
    expect(addsShare(stored, null)).toBe(true);
    expect(addsShare(stored, stored)).toBe(false);
    expect(addsShare({ ...stored, endMonth: '2026-05' }, stored)).toBe(false);
    expect(addsShare({ ...stored, percentBps: 3000 }, stored)).toBe(false);
    expect(addsShare({ ...stored, percentBps: 4001 }, stored)).toBe(true);
    expect(addsShare({ ...stored, startMonth: '2026-02' }, stored)).toBe(true);
    expect(addsShare({ ...stored, endMonth: null }, stored)).toBe(true);
    expect(addsShare(stored, { ...stored, endMonth: null })).toBe(false);
  });
});

describe('budgetViolation', () => {
  it('accepts a limit for one month, some months or every month', () => {
    expect(budgetViolation({ ...budgetFields() })).toBeNull();
    expect(
      budgetViolation({ ...budgetFields({ endMonth: '2026-12' }) }),
    ).toBeNull();
    expect(
      budgetViolation({
        ...budgetFields({ fixedCents: 0, percentBps: goals.maxPercentBps }),
      }),
    ).toBeNull();
  });

  it.each([
    { categoryId: 'x' },
    { fixedCents: 0 },
    { fixedCents: limits.maxCents + 1 },
    { fixedCents: 10.5 },
    { percentBps: goals.maxPercentBps + 1 },
    { startMonth: '2026-13' },
    { endMonth: '2026-11' },
    { endMonth: 'sempre' },
  ])('refuses %p', (over) => {
    expect(budgetViolation({ ...budgetFields(), ...over })).not.toBeNull();
  });
});

describe('contributionViolation', () => {
  it('accepts an amount in a month of a goal', () => {
    expect(contributionViolation({ ...contributionFields() })).toBeNull();
  });

  it.each([
    { goalId: 'x' },
    { month: '2026-00' },
    { amountCents: 0 },
    { amountCents: limits.maxCents + 1 },
    { amountCents: 10.5 },
  ])('refuses %p', (over) => {
    expect(
      contributionViolation({ ...contributionFields(), ...over }),
    ).not.toBeNull();
  });
});

describe('objectiveViolation', () => {
  it('accepts a name with a target, featured or not', () => {
    expect(objectiveViolation({ ...objectiveFields() })).toBeNull();
    expect(
      objectiveViolation({ ...objectiveFields({ featured: true }) }),
    ).toBeNull();
    expect(
      objectiveViolation({
        ...objectiveFields({ targetCents: limits.maxCents }),
      }),
    ).toBeNull();
    expect(objectiveViolation({ name: 'Viagem', targetCents: 1 })).toBeNull();
  });

  it.each([
    { name: ' ' },
    { name: 'x'.repeat(limits.nameMaxLength + 1) },
    { name: 'Via\u0000gem' },
    { targetCents: 0 },
    { targetCents: -1 },
    { targetCents: 10.5 },
    { targetCents: limits.maxCents + 1 },
    { targetCents: '100' },
    { featured: 'true' },
    { featured: 1 },
    { featured: null },
  ])('refuses %p', (over) => {
    expect(
      objectiveViolation({ ...objectiveFields(), ...over }),
    ).not.toBeNull();
  });
});

describe('depositViolation', () => {
  it('accepts an amount in a month for an objective', () => {
    expect(depositViolation({ ...depositFields() })).toBeNull();
    expect(
      depositViolation({ ...depositFields({ amountCents: limits.maxCents }) }),
    ).toBeNull();
  });

  it.each([
    { objectiveId: 'x' },
    { objectiveId: undefined },
    { objectiveId: null },
    { month: '2026-00' },
    { month: 'dezembro' },
    { amountCents: 0 },
    { amountCents: -1 },
    { amountCents: limits.maxCents + 1 },
    { amountCents: 10.5 },
  ])('refuses %p', (over) => {
    expect(depositViolation({ ...depositFields(), ...over })).not.toBeNull();
  });
});

describe('openingViolation', () => {
  it.each([0, 1, -1, limits.maxCents, -limits.maxCents])(
    'accepts %p cents',
    (amountCents) => {
      expect(
        openingViolation({ ...openingFields({ amountCents }) }),
      ).toBeNull();
    },
  );

  it.each([
    { month: '2026-13' },
    { month: undefined },
    { amountCents: limits.maxCents + 1 },
    { amountCents: -limits.maxCents - 1 },
    { amountCents: 10.5 },
    { amountCents: '100' },
    { amountCents: undefined },
  ])('refuses %p', (over) => {
    expect(openingViolation({ ...openingFields(), ...over })).not.toBeNull();
  });
});

describe('categoryViolation', () => {
  it('accepts a name with a color and an icon of the brand', () => {
    expect(categoryViolation({ ...categoryFields() })).toBeNull();
  });

  it.each([
    { name: '' },
    { name: 'x'.repeat(categories.nameMaxLength + 1) },
    { color: 'neon' },
    { color: 7 },
    { icon: 'rocket' },
    { archived: 'true' },
    { archived: 1 },
    { archived: null },
  ])('refuses %p', (over) => {
    expect(categoryViolation({ ...categoryFields(), ...over })).not.toBeNull();
  });
});

describe('paymentMethodViolation', () => {
  it('accepts a name with a colour, with or without an owner and a closing day', () => {
    expect(paymentMethodViolation({ ...paymentMethodFields() })).toBeNull();
    expect(
      paymentMethodViolation({
        ...paymentMethodFields({ ownerId: ID, closingDay: 31 }),
      }),
    ).toBeNull();
    expect(
      paymentMethodViolation({ ...paymentMethodFields(), color: '#D4813A' }),
    ).toBeNull();
  });

  it.each([
    { name: '' },
    { name: 'x'.repeat(methods.nameMaxLength + 1) },
    { color: 'neon' },
    { ownerId: 'me' },
    { ownerId: undefined },
    { closingDay: 0 },
    { closingDay: methods.closingDay.max + 1 },
    { closingDay: 1.5 },
    { closingDay: undefined },
    { archived: 'true' },
  ])('refuses %p', (over) => {
    expect(
      paymentMethodViolation({ ...paymentMethodFields(), ...over }),
    ).not.toBeNull();
  });
});

describe('what an expense was paid with', () => {
  it('is optional, and an older app that does not send it leaves it empty', () => {
    const { paidWithId: _, afterClosing: __, ...old } = expense();
    expect(expenseViolation(expense({ paidWithId: ID }))).toBeNull();
    expect(expenseViolation(old)).toBeNull();
    expect(
      parseOperation({ opId: ID, id: ID, type: 'expense.put', data: old }),
    ).toMatchObject({
      operation: { data: { paidWithId: null, afterClosing: false } },
    });
  });

  it('keeps whether it fell after the closing day, and refuses what is not yes or no', () => {
    expect(
      parseOperation({
        opId: ID,
        id: ID,
        type: 'expense.put',
        data: expense({ afterClosing: true }),
      }),
    ).toMatchObject({ operation: { data: { afterClosing: true } } });
    expect(expenseViolation({ ...expense(), afterClosing: 'yes' })).toBe(
      'Fechamento inválido.',
    );
  });

  it('refuses what is not an id', () => {
    expect(expenseViolation({ ...expense(), paidWithId: 'card' })).toBe(
      'Forma de pagamento inválida.',
    );
  });
});

describe('custom category colour', () => {
  it.each(categories.customColor.valid)('accepts %j', (color) => {
    expect(categoryViolation({ ...categoryFields(), color })).toBeNull();
  });

  it.each(categories.customColor.invalid)('refuses %j', (color) => {
    expect(categoryViolation({ ...categoryFields(), color })).toBe(
      'Cor inválida.',
    );
  });
});

describe('parseOperation beyond expenses and incomes', () => {
  it('accepts goals, what was put in them and categories', () => {
    for (const operation of [
      putGoal(ID),
      putContribution(ID),
      putCategory(ID, { name: ' Pet ' }),
      remove('goal.delete', ID),
      remove('contribution.delete', ID),
      putBudget(ID),
      remove('budget.delete', ID),
    ]) {
      expect(parseOperation(operation)).toMatchObject({
        ok: true,
        operation: { type: operation.type, id: ID },
      });
    }
    expect(parseOperation(putCategory(ID, { name: ' Pet ' }))).toMatchObject({
      operation: { data: { name: 'Pet' } },
    });
  });

  it('keeps archived and drops what else a category put carries', () => {
    const operation = putCategory(ID, { archived: true });
    const parsed = parseOperation({
      ...operation,
      data: { ...categoryFields({ archived: true }), position: 3, spaceId: ID },
    });
    expect(parsed).toEqual({ ok: true, operation });
  });

  it('takes a category put without archived as active', () => {
    const operation = putCategory(ID);
    const parsed = parseOperation({
      ...operation,
      data: { name: 'Pet', color: 'sage', icon: 'dots' },
    });
    expect(parsed).toEqual({ ok: true, operation });
  });

  it('refuses a category put whose archived is not a boolean', () => {
    expect(
      parseOperation({
        ...putCategory(ID),
        data: { ...categoryFields(), archived: 'sim' },
      }),
    ).toMatchObject({ ok: false, reason: 'Arquivamento inválido.' });
  });

  it('refuses a type that is only a property of every object', () => {
    expect(
      parseOperation({ opId: ID, id: ID, type: 'toString', data: {} }),
    ).toMatchObject({ ok: false });
  });

  it('refuses them with the reason', () => {
    expect(
      parseOperation(putGoal(ID, { fixedCents: 0, percentBps: 0 })),
    ).toMatchObject({
      ok: false,
      reason: 'Informe um valor fixo ou uma parte das entradas.',
    });
    expect(parseOperation({ ...putGoal(ID), data: null })).toMatchObject({
      ok: false,
    });
  });
});

describe('parseOperation for objectives, deposits and the opening balance', () => {
  it('accepts the three puts and their deletes', () => {
    for (const operation of [
      putObjective(ID),
      putDeposit(ID),
      putOpening(ID),
      putOpening(ID, { amountCents: -5000 }),
      remove('objective.delete', ID),
      remove('deposit.delete', ID),
      remove('opening.delete', ID),
    ]) {
      expect(parseOperation(operation)).toEqual({ ok: true, operation });
    }
  });

  it('trims the name of an objective and drops what else the put carries', () => {
    const operation = putObjective(ID, { featured: true });
    const parsed = parseOperation({
      ...operation,
      data: {
        ...objectiveFields({ featured: true }),
        name: ' Viagem ',
        spaceId: ID,
      },
    });
    expect(parsed).toEqual({ ok: true, operation });
  });

  it('takes an objective put without featured as not featured', () => {
    const operation = putObjective(ID);
    const parsed = parseOperation({
      ...operation,
      data: { name: 'Viagem', targetCents: 800000 },
    });
    expect(parsed).toEqual({ ok: true, operation });
  });

  it('drops what else a deposit and an opening balance carry', () => {
    const deposit = putDeposit(ID);
    const opening = putOpening(ID);
    for (const operation of [deposit, opening]) {
      const parsed = parseOperation({
        ...operation,
        data: {
          ...(operation as { data: object }).data,
          spaceId: ID,
          name: 'x',
        },
      });
      expect(parsed).toEqual({ ok: true, operation });
    }
  });

  it('refuses them with the reason', () => {
    expect(
      parseOperation({
        ...putObjective(ID),
        data: { ...objectiveFields(), featured: 'sim' },
      }),
    ).toMatchObject({ ok: false, reason: 'Destaque inválido.' });
    expect(parseOperation(putObjective(ID, { targetCents: 0 }))).toMatchObject({
      ok: false,
      reason: 'Informe um valor maior que zero.',
    });
    expect(
      parseOperation({
        ...putDeposit(ID),
        data: { month: '2026-12', amountCents: 1 },
      }),
    ).toMatchObject({ ok: false, reason: 'Escolha um objetivo.' });
    expect(
      parseOperation(putOpening(ID, { amountCents: limits.maxCents + 1 })),
    ).toMatchObject({ ok: false, reason: 'Valor inválido.' });
    expect(parseOperation(putOpening(ID, { month: '2026-13' }))).toMatchObject({
      ok: false,
      reason: 'Mês inválido.',
    });
  });
});

describe('parseOperation', () => {
  it('trims the name of a valid put', () => {
    const parsed = parseOperation(putExpense(ID, { name: '  Aluguel ' }));
    expect(parsed).toMatchObject({
      ok: true,
      operation: { data: { name: 'Aluguel' } },
    });
  });

  it('drops fields the contract does not have', () => {
    const operation = putIncome(ID);
    const parsed = parseOperation({
      ...operation,
      spaceId: ID,
      data: { ...incomeFields(), spaceId: ID },
    });
    expect(parsed).toEqual({ ok: true, operation });
  });

  it('echoes the operation id when it refuses', () => {
    const operation = putIncome(ID, { amountCents: 0 });
    expect(parseOperation(operation)).toMatchObject({
      ok: false,
      opId: operation.opId,
      id: ID,
    });
  });

  it.each([
    null,
    'x',
    { opId: ID, type: 'expense.delete', id: 'nope' },
    { type: 'expense.delete', id: ID },
    { opId: 'nope', type: 'expense.delete', id: ID },
    { opId: ID, type: 'budget.put', id: ID },
    { opId: ID, type: 'income.put', id: ID, data: null },
  ])('refuses %p', (raw) => {
    expect(parseOperation(raw).ok).toBe(false);
  });
});
