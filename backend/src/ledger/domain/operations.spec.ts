import limits from '../../../../shared/ledger.json';
import {
  expenseFields,
  incomeFields,
  putExpense,
  putIncome,
} from '../../../test/ledger-fixtures';
import { YEAR_RANGE } from '../../common/month';
import {
  type ExpenseFields,
  expenseViolation,
  incomeViolation,
  LEDGER_LIMITS,
  MAX_OPERATIONS,
  parseOperation,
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
    expect(MAX_OPERATIONS).toBe(limits.maxOperations);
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
