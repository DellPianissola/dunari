import type {
  CategoryView,
  ExpenseView,
  IncomeView,
  PaymentMethodView,
} from '@dunari/contracts/ledger';
import type { SpaceMemberView } from '@dunari/contracts/spaces';
import {
  emptyText,
  filterLedger,
  filtersLabel,
  isFiltering,
  NO_FILTER,
  pickedCount,
  prunedFilter,
  reachesIncomes,
} from './filters';
import { EVERYONE, FORMER_MEMBER } from './ledger';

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
  id: over.name ?? 'income',
  name: 'Salário',
  month: '2026-12',
  amountCents: 500000,
  memberId: null,
  deleted: false,
  ...over,
});

const MEMBERS = [
  { userId: 'paul', name: 'Paul', active: true },
  { userId: 'chani', name: 'Chani', active: true },
] as SpaceMemberView[];

const EXPENSES = [
  expense({ name: 'Aluguel', kind: 'RECURRING', categoryId: 'home' }),
  expense({ name: 'Sofá', kind: 'INSTALLMENT', categoryId: 'home' }),
  expense({ name: 'Feira', spentById: 'paul' }),
  expense({ name: 'Farmácia', categoryId: 'health', spentById: 'chani' }),
  expense({ name: 'Presente', spentById: 'gone' }),
];
const INCOMES = [
  income({ name: 'Salário', memberId: 'paul' }),
  income({ name: 'Freela', memberId: 'chani' }),
  income({ name: 'Aluguel recebido' }),
];

const names = (items: { name: string }[]) => items.map((item) => item.name);
const shown = (patch: Partial<typeof NO_FILTER>) =>
  filterLedger(
    { expenses: EXPENSES, incomes: INCOMES },
    { ...NO_FILTER, ...patch },
    MEMBERS,
  );

describe('filterLedger', () => {
  it('hands the same lists back when nothing is filtered', () => {
    const ledger = { expenses: EXPENSES, incomes: INCOMES };

    expect(filterLedger(ledger, NO_FILTER, MEMBERS)).toBe(ledger);
  });

  it('finds a name whatever the case and the accents', () => {
    const { expenses, incomes } = shown({ name: '  FARMACIA ' });

    expect(names(expenses)).toEqual(['Farmácia']);
    expect(incomes).toEqual([]);
  });

  it('matches the name of incomes as well', () => {
    const { expenses, incomes } = shown({ name: 'aluguel' });

    expect(names(expenses)).toEqual(['Aluguel']);
    expect(names(incomes)).toEqual(['Aluguel recebido']);
  });

  it('keeps any of the payment kinds picked', () => {
    const { expenses } = shown({ kinds: ['RECURRING', 'INSTALLMENT'] });

    expect(names(expenses)).toEqual(['Aluguel', 'Sofá']);
  });

  it('keeps any of the categories picked', () => {
    const { expenses } = shown({ categoryIds: ['health', 'home'] });

    expect(names(expenses)).toEqual(['Aluguel', 'Sofá', 'Farmácia']);
  });

  it('leaves incomes alone when only kind or category is filtered', () => {
    const { incomes } = shown({ kinds: ['ONE_OFF'], categoryIds: ['food'] });

    expect(incomes).toBe(INCOMES);
  });

  it('credits a person only with what is theirs alone', () => {
    const { expenses, incomes } = shown({ spenderIds: ['paul'] });

    expect(names(expenses)).toEqual(['Feira']);
    expect(names(incomes)).toEqual(['Salário']);
  });

  it('tells shared entries and former members apart', () => {
    expect(names(shown({ spenderIds: [EVERYONE] }).expenses)).toEqual([
      'Aluguel',
      'Sofá',
    ]);
    expect(names(shown({ spenderIds: [EVERYONE] }).incomes)).toEqual([
      'Aluguel recebido',
    ]);
    expect(names(shown({ spenderIds: [FORMER_MEMBER] }).expenses)).toEqual([
      'Presente',
    ]);
  });

  it('asks every dimension to agree', () => {
    const { expenses } = shown({
      name: 'a',
      kinds: ['ONE_OFF'],
      categoryIds: ['food', 'health'],
      spenderIds: ['chani', 'paul'],
    });

    expect(names(expenses)).toEqual(['Feira', 'Farmácia']);
  });
});

describe('filtering by what it was paid with', () => {
  it('keeps the expenses of the picked methods and leaves the incomes alone', () => {
    const ledger = {
      expenses: [
        expense({ name: 'Mercado', paidWithId: 'card' }),
        expense({ name: 'Feira', paidWithId: 'pix' }),
        expense({ name: 'Padaria' }),
      ],
      incomes: [],
    };
    const filter = { ...NO_FILTER, paidWithIds: ['card'] };
    expect(
      filterLedger(ledger, filter, MEMBERS).expenses.map(({ name }) => name),
    ).toEqual(['Mercado']);
    expect(reachesIncomes(filter)).toBe(false);
  });
});

describe('filter state', () => {
  it('is filtering once any dimension is in use', () => {
    expect(isFiltering(NO_FILTER)).toBe(false);
    expect(isFiltering({ ...NO_FILTER, name: ' ' })).toBe(false);
    expect(isFiltering({ ...NO_FILTER, name: 'x' })).toBe(true);
    expect(isFiltering({ ...NO_FILTER, kinds: ['ONE_OFF'] })).toBe(true);
    expect(isFiltering({ ...NO_FILTER, categoryIds: ['food'] })).toBe(true);
    expect(isFiltering({ ...NO_FILTER, paidWithIds: ['card'] })).toBe(true);
    expect(isFiltering({ ...NO_FILTER, spenderIds: ['paul'] })).toBe(true);
  });

  it('reaches the incomes only by name or by person', () => {
    expect(reachesIncomes(NO_FILTER)).toBe(false);
    expect(
      reachesIncomes({ ...NO_FILTER, kinds: ['ONE_OFF'], categoryIds: ['a'] }),
    ).toBe(false);
    expect(reachesIncomes({ ...NO_FILTER, name: ' ' })).toBe(false);
    expect(reachesIncomes({ ...NO_FILTER, name: 'x' })).toBe(true);
    expect(reachesIncomes({ ...NO_FILTER, spenderIds: ['paul'] })).toBe(true);
  });

  it('drops the categories and people that are no longer offered', () => {
    const categories = [
      { id: 'food', deleted: false },
      { id: 'gone', deleted: true },
    ] as CategoryView[];
    const filter = {
      name: 'x',
      kinds: ['ONE_OFF' as const],
      categoryIds: ['food', 'gone', 'never'],
      paidWithIds: ['card', 'gone', 'never'],
      spenderIds: ['paul', 'left', EVERYONE],
    };
    const methods = [
      { id: 'card', deleted: false },
      { id: 'gone', deleted: true },
    ] as PaymentMethodView[];

    expect(prunedFilter(filter, categories, MEMBERS, methods)).toEqual({
      ...filter,
      categoryIds: ['food'],
      paidWithIds: ['card'],
      spenderIds: ['paul', EVERYONE],
    });
  });

  it('hands back the same filter when nothing was dropped', () => {
    const categories = [{ id: 'food', deleted: false }] as CategoryView[];
    const filter = {
      ...NO_FILTER,
      categoryIds: ['food'],
      spenderIds: ['paul'],
    };

    expect(prunedFilter(filter, categories, MEMBERS)).toBe(filter);
  });

  it('counts the options picked, leaving the search out', () => {
    expect(pickedCount({ ...NO_FILTER, name: 'x' })).toBe(0);
    expect(
      pickedCount({
        name: 'x',
        kinds: ['ONE_OFF', 'RECURRING'],
        categoryIds: ['food'],
        paidWithIds: ['card'],
        spenderIds: ['paul'],
      }),
    ).toBe(5);
  });

  it('says a list is empty because of the filter', () => {
    expect(emptyText('expenses', false)).toBe('Nenhum gasto neste mês.');
    expect(emptyText('expenses', true)).toBe('Nenhum gasto com estes filtros.');
    expect(emptyText('incomes', true)).toBe(
      'Nenhuma entrada com estes filtros.',
    );
  });
});

describe('filtersLabel', () => {
  it('says how many choices are active, agreeing in number', () => {
    expect(filtersLabel(NO_FILTER)).toBe('Filtros');
    expect(filtersLabel({ ...NO_FILTER, name: 'luz' })).toBe('Filtros');
    expect(filtersLabel({ ...NO_FILTER, kinds: ['ONE_OFF'] })).toBe(
      'Filtros, 1 ativo',
    );
    expect(
      filtersLabel({ ...NO_FILTER, kinds: ['ONE_OFF'], categoryIds: ['a'] }),
    ).toBe('Filtros, 2 ativos');
  });
});
