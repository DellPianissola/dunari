import type {
  CategoryView,
  ExpenseView,
  IncomeView,
  PaymentMethodView,
} from '@dunari/contracts/ledger';
import type { SpaceMemberView } from '@dunari/contracts/spaces';
import {
  accumulatedUntil,
  BIGGEST_ENTRIES,
  biggestEntries,
  byCategory,
  byMember,
  coloredSpenders,
  inPlace,
  carriedOver,
  dueCaption,
  dueLabel,
  entryCaption,
  entryDay,
  entryDetails,
  EVERYONE,
  FORMER_MEMBER,
  incomeCaption,
  installmentCents,
  isShared,
  monthEntries,
  monthSummary,
  nextDue,
  spenderIdOf,
  spenderName,
  spenderOptions,
  weightIn,
  yearRows,
  yearTotals,
} from './ledger';

const expense = (over: Partial<ExpenseView> = {}): ExpenseView => ({
  id: over.name ?? 'expense',
  name: 'Mercado',
  categoryId: 'food',
  spentById: null,
  startMonth: '2026-12',
  day: null,
  kind: 'ONE_OFF',
  totalCents: 10000,
  installments: null,
  firstInstallment: null,
  paidWithId: null,
  afterClosing: false,
  endMonth: null,
  deleted: false,
  ...over,
});

const income = (over: Partial<IncomeView> = {}): IncomeView => ({
  id: 'income',
  name: 'Salário',
  month: '2026-12',
  amountCents: 500000,
  memberId: null,
  deleted: false,
  ...over,
});

const category = (id: string): CategoryView => ({
  id,
  name: id,
  color: 'copper',
  icon: 'home',
  position: 0,
  archived: false,
  deleted: false,
});

describe('installmentCents', () => {
  it.each([
    [10000, 3],
    [100, 3],
    [1, 2],
    [129720, 7],
    [999999999, 24],
  ])('splits %i in %i without losing a cent', (total, count) => {
    const parts = Array.from({ length: count }, (_, i) =>
      installmentCents(total, count, i + 1),
    );
    expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
    expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1);
    expect([...parts].sort((a, b) => b - a)).toEqual(parts);
  });
});

describe('weightIn', () => {
  it('weighs a one-off only in its month', () => {
    const item = expense();
    expect(weightIn(item, '2026-12')).toBe(10000);
    expect(weightIn(item, '2026-11')).toBe(0);
    expect(weightIn(item, '2027-01')).toBe(0);
  });

  it('carries an installment plan across the year', () => {
    const item = expense({
      kind: 'INSTALLMENT',
      startMonth: '2026-11',
      installments: 3,
      firstInstallment: 1,
      paidWithId: null,
      afterClosing: false,
      totalCents: 10000,
    });
    expect(weightIn(item, '2026-10')).toBe(0);
    expect(weightIn(item, '2026-11')).toBe(3334);
    expect(weightIn(item, '2026-12')).toBe(3333);
    expect(weightIn(item, '2027-01')).toBe(3333);
    expect(weightIn(item, '2027-02')).toBe(0);
  });

  it('starts from the installment a running purchase was at', () => {
    const item = expense({
      kind: 'INSTALLMENT',
      startMonth: '2026-12',
      installments: 10,
      firstInstallment: 9,
      paidWithId: null,
      afterClosing: false,
      totalCents: 100000,
    });
    expect(weightIn(item, '2026-12')).toBe(10000);
    expect(weightIn(item, '2027-01')).toBe(10000);
    expect(weightIn(item, '2027-02')).toBe(0);
  });

  it('repeats a recurring expense until its end', () => {
    const open = expense({ kind: 'RECURRING', startMonth: '2026-06' });
    const closed = expense({
      kind: 'RECURRING',
      startMonth: '2026-06',
      endMonth: '2026-08',
    });
    expect(weightIn(open, '2026-05')).toBe(0);
    expect(weightIn(open, '2031-01')).toBe(10000);
    expect(weightIn(closed, '2026-08')).toBe(10000);
    expect(weightIn(closed, '2026-09')).toBe(0);
  });

  it('ignores a deleted expense', () => {
    expect(weightIn(expense({ deleted: true }), '2026-12')).toBe(0);
  });
});

describe('month', () => {
  const expenses = [
    expense({ name: 'Aluguel', kind: 'RECURRING', day: 5, totalCents: 217000 }),
    expense({ name: 'Mercado', day: 12, totalCents: 135500 }),
    expense({
      name: 'Sofá',
      kind: 'INSTALLMENT',
      startMonth: '2026-11',
      installments: 2,
      firstInstallment: 1,
      paidWithId: null,
      afterClosing: false,
      totalCents: 200000,
    }),
    expense({ name: 'Antigo', startMonth: '2026-10' }),
  ];
  const incomes = [income(), income({ id: 'old', month: '2026-11' })];

  it('hands out a list of its own each time, so sorting one leaves the next alone', () => {
    const first = monthEntries(expenses, '2026-12');
    first.reverse();
    expect(monthEntries(expenses, '2026-12')).toEqual(first.reverse());
    expect(monthEntries(expenses, '2026-11')).not.toEqual(first);
  });

  it('lists what weighs in the month, by day', () => {
    const entries = monthEntries(expenses, '2026-12');
    expect(entries.map((entry) => entry.expense.name)).toEqual([
      'Aluguel',
      'Mercado',
      'Sofá',
    ]);
    expect(entries[2].installment).toEqual({ current: 2, total: 2 });
    expect(entries.map(entryCaption)).toEqual([
      'Todo mês',
      'À vista',
      'Parcela 2 de 2',
    ]);
  });

  it('sums incomes, expenses and what is left', () => {
    expect(monthSummary(expenses, incomes, '2026-12')).toEqual({
      incomeCents: 500000,
      expenseCents: 452500,
      balanceCents: 47500,
    });
    expect(monthSummary(expenses, incomes, '2026-09')).toEqual({
      incomeCents: 0,
      expenseCents: 0,
      balanceCents: 0,
    });
  });

  it('knows what continues next month', () => {
    expect(
      carriedOver(expenses, '2026-11').map((entry) => entry.expense.name),
    ).toEqual(['Sofá']);
    expect(
      carriedOver(expenses, '2026-12').map((entry) => entry.expense.name),
    ).toEqual(['Aluguel']);
  });
});

describe('shares', () => {
  const members: SpaceMemberView[] = [
    { userId: 'paul', name: 'Paul', role: 'OWNER', active: true },
    { userId: 'chani', name: 'Chani', role: 'MEMBER', active: true },
  ];
  const entries = monthEntries(
    [
      expense({
        name: 'a',
        categoryId: 'home',
        spentById: 'paul',
        totalCents: 6000,
      }),
      expense({
        name: 'b',
        categoryId: 'food',
        spentById: 'chani',
        totalCents: 3000,
      }),
      expense({ name: 'c', categoryId: 'home', totalCents: 1000 }),
    ],
    '2026-12',
  );

  it('ranks categories and leaves out the empty ones', () => {
    const result = byCategory(entries, ['food', 'home', 'car'].map(category));
    expect(
      result.map((share) => [share.item.id, share.cents, share.percent]),
    ).toEqual([
      ['home', 7000, 70],
      ['food', 3000, 30],
    ]);
  });

  it('splits by who spent, with a row for everyone', () => {
    const result = byMember(entries, members);
    expect(result.map((share) => [share.item.id, share.cents])).toEqual([
      ['paul', 6000],
      ['chani', 3000],
      [EVERYONE, 1000],
    ]);
    expect(result[2].item.name).toBe('Os dois');
    expect(byMember(entries, members.slice(0, 1)).at(-1)?.item.name).toBe(
      'Todos',
    );
  });

  it('gives a member who left a line of their own', () => {
    const alone = members.slice(0, 1);
    const result = byMember(entries, alone);
    expect(result.map((share) => [share.item.id, share.cents])).toEqual([
      ['paul', 6000],
      [FORMER_MEMBER, 3000],
      [EVERYONE, 1000],
    ]);
    expect(result.reduce((total, share) => total + share.cents, 0)).toBe(10000);
    expect(result.reduce((total, share) => total + share.percent, 0)).toBe(100);
    expect(spenderName(alone, 'chani')).toBe('Ex-membro');
    expect(spenderName(alone, null)).toBe('Todos');
    expect(spenderName(members, 'chani')).toBe('Chani');
  });

  it('colors a member by position, whoever spent more', () => {
    const colorOf = (list: typeof entries, id: string) =>
      byMember(list, members).find((share) => share.item.id === id)?.item.color;
    const reversed = monthEntries(
      [
        expense({ name: 'a', spentById: 'paul', totalCents: 100 }),
        expense({ name: 'b', spentById: 'chani', totalCents: 900 }),
      ],
      '2026-12',
    );
    expect(byMember(reversed, members)[0].item.id).toBe('chani');
    expect(colorOf(entries, 'paul')).toBe('copper');
    expect(colorOf(reversed, 'paul')).toBe('copper');
    expect(colorOf(entries, 'chani')).toBe('sand');
    expect(colorOf(reversed, 'chani')).toBe('sand');
    expect(colorOf(entries, EVERYONE)).toBe('teal');
  });

  it('keeps every item in its place, whoever spent more or nothing', () => {
    const spenders = coloredSpenders(members);
    const result = inPlace(spenders, byMember(entries, members));
    expect(result.map((share) => share.item.id)).toEqual(
      spenders.map((spender) => spender.id),
    );
    expect(result.find((share) => share.item.id === 'chani')?.cents).toBe(3000);
    expect(result.find((share) => share.item.id === FORMER_MEMBER)).toEqual({
      item: spenders.find((spender) => spender.id === FORMER_MEMBER),
      cents: 0,
      percent: 0,
    });
  });

  it('rounds a set of shares so it sums to 100', () => {
    const thirds = monthEntries(
      ['paul', 'chani', null].map((spentById, index) =>
        expense({ name: String(index), spentById, totalCents: 1000 }),
      ),
      '2026-12',
    );
    expect(byMember(thirds, members).map((share) => share.percent)).toEqual([
      34, 33, 33,
    ]);
  });

  it('knows a shared space and offers who can spend', () => {
    expect(isShared({ members })).toBe(true);
    expect(isShared({ members: members.slice(0, 1) })).toBe(false);
    expect(spenderOptions(members)).toEqual([
      { value: 'paul', label: 'Paul' },
      { value: 'chani', label: 'Chani' },
      { value: EVERYONE, label: 'Os dois' },
    ]);
  });

  it('picks the largest expenses of the month', () => {
    const many = monthEntries(
      Array.from({ length: BIGGEST_ENTRIES + 2 }, (_, index) =>
        expense({ name: String(index), totalCents: (index + 1) * 100 }),
      ),
      '2026-12',
    );
    const biggest = biggestEntries(many);
    expect(biggest).toHaveLength(BIGGEST_ENTRIES);
    expect(biggest.map((entry) => entry.cents)).toEqual([
      700, 600, 500, 400, 300,
    ]);
    expect(biggestEntries(many, 1)).toHaveLength(1);
  });

  it('describes an entry by category, payment and person', () => {
    const february = monthEntries(
      [expense({ startMonth: '2027-02', day: 31, spentById: 'paul' })],
      '2027-02',
    )[0];
    const lists = { categories: [category('food')], paymentMethods: [] };
    expect(entryDetails(february, lists, { members })).toBe(
      'food · À vista · Paul',
    );
    expect(
      entryDetails(february, lists, { members: members.slice(0, 1) }),
    ).toBe('food · À vista');
    expect(
      entryDetails(
        february,
        { categories: [], paymentMethods: [] },
        { members: [] },
      ),
    ).toBe('À vista');
    expect(entryDetails(february, lists, { members }, { grouped: true })).toBe(
      'food · Paul',
    );
    const second = { ...february, installment: { current: 2, total: 3 } };
    expect(entryDetails(second, lists, { members }, { grouped: true })).toBe(
      'food · Parcela 2 de 3 · Paul',
    );
    const paid = {
      ...february,
      expense: { ...february.expense, paidWithId: 'card' },
    };
    const cards = [{ id: 'card', name: 'Nubank' }] as PaymentMethodView[];
    expect(
      entryDetails(paid, { ...lists, paymentMethods: cards }, { members }),
    ).toBe('food · À vista · Nubank · Paul');
    expect(entryDay(february, '2027-02')).toBe('28');
    expect(
      entryDay({ ...february, expense: expense({ day: 5 }) }, '2027-02'),
    ).toBe('05');
    expect(entryDay({ ...february, expense: expense() }, '2027-02')).toBe('·');
  });

  it('says whose income it is only in a shared space', () => {
    expect(incomeCaption(income({ memberId: 'chani' }), { members })).toBe(
      'Chani',
    );
    expect(incomeCaption(income(), { members })).toBe('Os dois');
    expect(
      incomeCaption(income(), { members: members.slice(0, 1) }),
    ).toBeNull();
  });
});

describe('year', () => {
  const expenses = [
    expense({ kind: 'RECURRING', startMonth: '2025-11', totalCents: 100000 }),
  ];
  const incomes = [
    income({ id: 'a', month: '2025-11', amountCents: 300000 }),
    income({ id: 'b', month: '2026-01', amountCents: 150000 }),
  ];

  it('has twelve rows and carries the balance from earlier years', () => {
    const rows = yearRows(expenses, incomes, 2026);
    expect(rows).toHaveLength(12);
    expect(rows[0]).toEqual({
      month: '2026-01',
      incomeCents: 150000,
      expenseCents: 100000,
      balanceCents: 50000,
      accumulatedCents: 150000,
    });
    expect(rows[1].accumulatedCents).toBe(50000);
    expect(yearTotals(rows)).toEqual({
      incomeCents: 150000,
      expenseCents: 1200000,
      balanceCents: -1050000,
    });
  });

  it('is empty for a year before the first data', () => {
    const rows = yearRows(expenses, incomes, 2024);
    expect(rows).toHaveLength(12);
    expect(rows[0].month).toBe('2024-01');
    expect(rows.every((row) => row.accumulatedCents === 0)).toBe(true);
    expect(yearTotals(rows)).toEqual({
      incomeCents: 0,
      expenseCents: 0,
      balanceCents: 0,
    });
  });

  it('accumulates from the first month with data', () => {
    expect(accumulatedUntil(expenses, incomes, '2025-10')).toBe(0);
    expect(accumulatedUntil(expenses, incomes, '2025-12')).toBe(100000);
    expect(accumulatedUntil([], [], '2026-12')).toBe(0);
  });
});

describe('opening balance', () => {
  const expenses = [
    expense({ kind: 'RECURRING', startMonth: '2025-11', totalCents: 100000 }),
  ];
  const incomes = [income({ id: 'a', month: '2025-11', amountCents: 300000 })];
  const opening = { month: '2026-03', amountCents: 500000 };

  it('restarts the accumulated balance in its month', () => {
    const rows = yearRows(expenses, incomes, 2026, opening);
    expect(rows.map((row) => row.accumulatedCents).slice(0, 4)).toEqual([
      0, -100000, 400000, 300000,
    ]);
    expect(accumulatedUntil(expenses, incomes, '2026-02', opening)).toBe(
      -100000,
    );
    expect(accumulatedUntil(expenses, incomes, '2026-03', opening)).toBe(
      400000,
    );
  });

  it('carries into the years after and can be a debt', () => {
    const debt = { month: '2025-12', amountCents: -50000 };
    expect(yearRows(expenses, incomes, 2026, debt)[0].accumulatedCents).toBe(
      -250000,
    );
    expect(yearRows(expenses, incomes, 2027, opening)[0].accumulatedCents).toBe(
      -600000,
    );
  });

  it('counts with no entry at all', () => {
    expect(accumulatedUntil([], [], '2026-05', opening)).toBe(500000);
    expect(yearRows([], [], 2026, opening)[1].accumulatedCents).toBe(0);
  });
});

describe('nextDue', () => {
  const rent = expense({
    name: 'Aluguel',
    kind: 'RECURRING',
    startMonth: '2026-01',
    day: 5,
  });
  const card = expense({
    name: 'Cartão',
    kind: 'RECURRING',
    startMonth: '2026-01',
    day: 31,
  });

  it('picks the closest day still ahead', () => {
    const due = nextDue([rent, card], new Date(2026, 11, 20));
    expect(due).toMatchObject({ month: '2026-12', day: 31, inDays: 11 });
    expect(due?.expense.name).toBe('Cartão');
  });

  it('looks into next month when this one is over', () => {
    const due = nextDue([rent], new Date(2026, 11, 31));
    expect(due).toMatchObject({ month: '2027-01', day: 5, inDays: 5 });
  });

  it('moves day 31 to the end of a short month', () => {
    expect(nextDue([card], new Date(2027, 1, 1))).toMatchObject({
      day: 28,
      inDays: 27,
    });
  });

  it('leaves out what was spent once', () => {
    const spent = expense({ kind: 'ONE_OFF', startMonth: '2026-12', day: 20 });
    const due = nextDue([spent, card], new Date(2026, 11, 20));
    expect(due?.expense.name).toBe('Cartão');
    expect(nextDue([spent], new Date(2026, 11, 20))).toBeNull();
  });

  it('has nothing to say without a day', () => {
    expect(
      nextDue([expense({ kind: 'RECURRING' })], new Date(2026, 11, 1)),
    ).toBeNull();
  });

  it('words the distance', () => {
    expect(dueLabel(0)).toBe('Vence hoje');
    expect(dueLabel(1)).toBe('Vence amanhã');
    expect(dueLabel(5)).toBe('Vence em 5 dias');
    const due = nextDue([card], new Date(2027, 1, 1));
    if (!due) throw new Error('expected a due entry');
    expect(dueCaption(due)).toBe('Vence em 27 dias (28/02)');
  });
});

describe('a member who left', () => {
  const members: SpaceMemberView[] = [
    { userId: 'paul', name: 'Paul', role: 'OWNER', active: true },
    { userId: 'chani', name: 'Chani', role: 'MEMBER', active: false },
  ];

  it('is no longer offered and the space stops counting as shared', () => {
    expect(spenderOptions(members).map((option) => option.value)).toEqual([
      'paul',
      EVERYONE,
    ]);
    expect(isShared({ members })).toBe(false);
  });

  it('keeps what they spent under the former member', () => {
    expect(spenderIdOf(members, 'chani')).toBe(FORMER_MEMBER);
    expect(spenderName(members, 'chani')).toBe('Ex-membro');
  });
});
