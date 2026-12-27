import type { CategoryView, ExpenseView } from '@dunari/contracts/ledger';
import { type EntryOrder, entryGroups, entryOrderLabel } from './entryGroups';

const MONTH = '2026-12';

const expense = (name: string, over: Partial<ExpenseView> = {}) =>
  ({
    id: `${name}-${over.startMonth ?? MONTH}`,
    name,
    categoryId: 'home',
    spentById: null,
    startMonth: MONTH,
    day: 10,
    kind: 'ONE_OFF',
    totalCents: 1000,
    installments: null,
    firstInstallment: null,
    paidWithId: null,
    afterClosing: false,
    endMonth: null,
    deleted: false,
    ...over,
  }) as ExpenseView;

const CATEGORIES = [
  { id: 'home', name: 'Moradia' },
  { id: 'fun', name: 'Lazer' },
] as CategoryView[];

const show = (
  all: ExpenseView[],
  order: EntryOrder = 'DAY',
  shown: ExpenseView[] = all,
) =>
  entryGroups({ shown, all, month: MONTH, order, categories: CATEGORIES }).map(
    (group) => [
      group.label,
      group.entries.map((entry) => entry.expense.name),
      group.cents,
    ],
  );

describe('entryGroups', () => {
  it('splits what repeats from what is only of the month', () => {
    expect(
      show([
        expense('Cinema'),
        expense('Sofá', {
          kind: 'INSTALLMENT',
          installments: 2,
          totalCents: 3000,
        }),
        expense('Aluguel', { kind: 'RECURRING', startMonth: '2026-01' }),
        expense('Feira', { day: 2 }),
      ]),
    ).toEqual([
      ['Todo mês', ['Aluguel'], 1000],
      ['Parcelas', ['Sofá'], 1500],
      ['Só deste mês', ['Feira', 'Cinema'], 2000],
    ]);
  });

  it('takes an undated expense of the neighbouring month as one that repeats', () => {
    expect(
      show([
        expense('Internet', { day: null }),
        expense('internet', { day: null, startMonth: '2026-11' }),
        expense('Água', { day: null }),
        expense('Agua', { day: null, startMonth: '2027-01' }),
      ]),
    ).toEqual([['Todo mês', ['Água', 'Internet'], 2000]]);
  });

  it('keeps the group when a filter hides the neighbouring month', () => {
    const internet = expense('Internet', { day: null, spentById: 'paul' });
    const before = expense('Internet', {
      day: null,
      spentById: 'chani',
      startMonth: '2026-11',
    });

    expect(show([internet, before], 'DAY', [internet])).toEqual([
      ['Todo mês', ['Internet'], 1000],
    ]);
  });

  it.each<[string, Partial<ExpenseView>, Partial<ExpenseView>]>([
    ['has a day', { day: 14 }, { day: 14 }],
    ['is of another category', { day: null }, { day: null, categoryId: 'fun' }],
    ['was removed', { day: null }, { day: null, deleted: true }],
    ['skipped a month', { day: null }, { day: null, startMonth: '2026-10' }],
  ])('does not when it %s', (_, now, other) => {
    expect(
      show([
        expense('Gasolina', now),
        expense('Gasolina', { startMonth: '2026-11', ...other }),
      ]),
    ).toEqual([['Só deste mês', ['Gasolina'], 1000]]);
  });

  it.each<[EntryOrder, string[]]>([
    ['DAY', ['Bar', 'Cinema', 'Almofada']],
    ['LATEST', ['Cinema', 'Bar', 'Almofada']],
    ['BIGGEST', ['Almofada', 'Bar', 'Cinema']],
    ['SMALLEST', ['Cinema', 'Bar', 'Almofada']],
    ['NAME', ['Almofada', 'Bar', 'Cinema']],
    ['CATEGORY', ['Bar', 'Cinema', 'Almofada']],
  ])('orders by %s', (order, names) => {
    const expenses = [
      expense('Almofada', { day: null, totalCents: 900 }),
      expense('Cinema', { day: 9, totalCents: 100, categoryId: 'fun' }),
      expense('Bar', { day: 3, totalCents: 500, categoryId: 'fun' }),
    ];
    expect(show(expenses, order)[0][1]).toEqual(names);
  });

  it('names the order', () => {
    expect(entryOrderLabel('BIGGEST')).toBe('Maior valor');
  });
});
