import { budget, budgetCategory, spent } from '../../testing/budgets';
import {
  budgetCaption,
  budgetLeft,
  budgetRule,
  budgetUsed,
  budgetChoices,
  budgetFormOf,
  budgetIn,
  budgetLabels,
  buildBudget,
  emptyBudgetForm,
  monthBudgets,
} from './budgets';

describe('budgetIn', () => {
  it('finds the live limit of a category in a month', () => {
    const closed = budget({ endMonth: '2026-05' });
    expect(budgetIn([closed], 'food', '2026-02')).toBeNull();
    expect(budgetIn([closed], 'food', '2026-05')).toBe(closed);
    expect(budgetIn([closed], 'food', '2026-06')).toBeNull();
    expect(budgetIn([closed], 'home', '2026-04')).toBeNull();
    expect(budgetIn([budget({ deleted: true })], 'food', '2026-04')).toBeNull();
  });
});

describe('monthBudgets', () => {
  const categories = [
    budgetCategory(),
    budgetCategory({ id: 'home', name: 'Moradia', position: 1 }),
  ];

  it('weighs what was spent in the category against its limit', () => {
    const [row] = monthBudgets(
      {
        categories,
        incomes: [],
        budgets: [budget()],
        expenses: [
          spent(),
          spent({ id: 'other', categoryId: 'home' }),
          spent({ id: 'late', startMonth: '2026-04' }),
          spent({
            id: 'card',
            kind: 'INSTALLMENT',
            totalCents: 10000,
            installments: 4,
            firstInstallment: 1,
            paidWithId: null,
            afterClosing: false,
            startMonth: '2026-02',
          }),
        ],
      },
      '2026-03',
    );
    expect(row).toMatchObject({
      limitCents: 80000,
      usedCents: 32500,
      leftCents: 47500,
      percent: 40,
      fill: 40,
      over: false,
    });
    expect(budgetCaption(row)).toBe('R$\u00a0325,00 de R$\u00a0800,00');
    expect(budgetUsed(row)).toBe('Usado R$\u00a0325,00');
    expect(budgetLeft(row)).toBe('Restam R$\u00a0475,00');
    expect(budgetRule(row)).toBeNull();
  });

  it('flags a category that went past its limit', () => {
    const [row] = monthBudgets(
      {
        categories,
        incomes: [],
        budgets: [budget({ fixedCents: 20000 })],
        expenses: [spent()],
      },
      '2026-03',
    );
    expect(row).toMatchObject({
      leftCents: -10000,
      percent: 150,
      fill: 100,
      over: true,
    });
    expect(budgetLeft(row)).toBe('Passou R$\u00a0100,00');
  });

  it('takes the limit from a share of the incomes of the month', () => {
    const income = {
      id: 'pay',
      name: 'Salário',
      month: '2026-03',
      amountCents: 500000,
      memberId: null,
      deleted: false,
    };
    const ledger = {
      categories,
      incomes: [income, { ...income, id: 'next', month: '2026-04' }],
      budgets: [budget({ fixedCents: 10000, percentBps: 1000 })],
      expenses: [spent()],
    };
    expect(monthBudgets(ledger, '2026-03')[0]).toMatchObject({
      limitCents: 60000,
      percent: 50,
    });
    expect(budgetRule(monthBudgets(ledger, '2026-03')[0])).toBe(
      'R$\u00a0100,00 + 10% das entradas',
    );
    expect(
      monthBudgets({ ...ledger, incomes: [] }, '2026-03')[0],
    ).toMatchObject({ limitCents: 10000, over: true });
    expect(
      monthBudgets(
        {
          ...ledger,
          incomes: [],
          budgets: [budget({ fixedCents: 0, percentBps: 1000 })],
        },
        '2026-03',
      )[0],
    ).toMatchObject({ limitCents: 0, percent: 100, fill: 100, over: true });
  });

  it('lists the categories in their order and skips months without limit', () => {
    const budgets = [
      budget({ id: 'b2', categoryId: 'home' }),
      budget({ endMonth: '2026-03' }),
    ];
    const rows = (month: string) =>
      monthBudgets(
        { categories, budgets, expenses: [], incomes: [] },
        month,
      ).map((row) => row.category.id);
    expect(rows('2026-03')).toEqual(['food', 'home']);
    expect(rows('2026-04')).toEqual(['home']);
    expect(rows('2026-02')).toEqual([]);
  });
});

describe('budgetChoices', () => {
  it('offers the active categories that have no limit in the month', () => {
    const categories = [
      budgetCategory(),
      budgetCategory({ id: 'home', position: 1 }),
      budgetCategory({ id: 'old', position: 2, archived: true }),
    ];
    const offered = budgetChoices(categories, [budget()], '2026-03');
    expect(offered.map(({ id }) => id)).toEqual(['home']);
  });
});

describe('budget form', () => {
  it('starts for this month alone', () => {
    expect(emptyBudgetForm('2026-03', [])).toMatchObject({ categoryId: '' });
    expect(emptyBudgetForm('2026-03', [budgetCategory()])).toEqual({
      categoryId: budgetCategory().id,
      fixed: '',
      percent: '',
      repeat: 'ONCE',
      until: '2026-04',
    });
  });

  it('shows how long the limit lasts', () => {
    expect(
      budgetFormOf(budget({ fixedCents: 0, percentBps: 1250 }), '2026-05'),
    ).toMatchObject({ fixed: '', percent: '12,5' });
    expect(budgetFormOf(budget(), '2026-05')).toMatchObject({
      fixed: '800,00',
      percent: '',
      repeat: 'ALWAYS',
    });
    expect(
      budgetFormOf(budget({ endMonth: '2026-08' }), '2026-05'),
    ).toMatchObject({ repeat: 'UNTIL', until: '2026-08' });
  });

  it('asks for a category and an amount', () => {
    const filled = {
      ...emptyBudgetForm('2026-03', []),
      categoryId: 'food',
      fixed: '500',
    };
    expect(buildBudget({ ...filled, categoryId: '' }, '2026-03')).toEqual({
      missing: 'Escolha a categoria',
    });
    expect(
      buildBudget({ ...filled, fixed: '', percent: '' }, '2026-03'),
    ).toEqual({
      missing: 'Informe o limite',
    });
    expect(buildBudget(filled, '2026-03')).toEqual({
      fields: {
        categoryId: 'food',
        fixedCents: 50000,
        percentBps: 0,
        endMonth: '2026-03',
      },
    });
    expect(
      buildBudget({ ...filled, fixed: '', percent: '12,5' }, '2026-03'),
    ).toMatchObject({ fields: { fixedCents: 0, percentBps: 1250 } });
    expect(
      buildBudget({ ...filled, percent: '120' }, '2026-03'),
    ).toHaveProperty('missing');
    const room = (endMonth: string | null) => (endMonth === null ? 1000 : 5000);
    expect(
      buildBudget({ ...filled, percent: '20' }, '2026-03', room),
    ).toHaveProperty('fields');
    expect(
      buildBudget(
        { ...filled, percent: '20', repeat: 'ALWAYS' },
        '2026-03',
        room,
      ),
    ).toEqual({ missing: 'Só restam 10% das entradas' });
    expect(
      buildBudget({ ...filled, repeat: 'ALWAYS' }, '2026-03'),
    ).toMatchObject({ fields: { endMonth: null } });
    expect(
      buildBudget({ ...filled, repeat: 'UNTIL', until: '2026-09' }, '2026-03'),
    ).toMatchObject({ fields: { endMonth: '2026-09' } });
  });

  it('says that only the month on screen changes in the past', () => {
    expect(budgetLabels(false, '2026-06').remove).toBe('Tirar limite');
    expect(budgetLabels(true, '2026-06').removeHint).toContain('junho');
  });
});
