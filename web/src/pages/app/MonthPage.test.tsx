import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  contribution,
  expense,
  goal,
  income,
  METHODS,
  SHARED,
  spaceValue,
} from '../../../testing/fixtures';
import { NO_FILTER } from '@dunari/core/lib/filters';
import {
  LedgerFilterProvider,
  useLedgerFilter,
} from '@dunari/core/sync/ledgerFilter';
import { renderUi } from '../../../testing/render';
import { MonthPage } from './MonthPage';

const space = vi.hoisted(() => ({ current: {} as never }));

vi.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: () => space.current,
}));

const EXPENSES = [
  expense({
    id: 'rent',
    name: 'Aluguel',
    kind: 'RECURRING',
    startMonth: '2026-11',
    totalCents: 180000,
    day: 20,
    spentById: 'paul',
  }),
  expense({
    id: 'market',
    name: 'Feira',
    categoryId: 'market',
    totalCents: 20000,
    spentById: 'chani',
  }),
  ...['Luz', 'Água', 'Gás', 'Internet', 'Café'].map((name, index) =>
    expense({ id: name, name, totalCents: 1000 * (index + 1) }),
  ),
];
const INCOMES = [
  income({ id: 'nov', month: '2026-11', amountCents: 200000 }),
  income({ id: 'dec', month: '2026-12', amountCents: 300000 }),
];

function show(patch: Parameters<typeof spaceValue>[0] = {}, month = '2026-12') {
  space.current = spaceValue({
    expenses: EXPENSES,
    incomes: INCOMES,
    ...patch,
  }) as never;
  const onMonth = vi.fn();
  const view = renderUi(<MonthPage month={month} onMonth={onMonth} />);
  return { ...view, onMonth };
}

function OnlyMarket() {
  const { setFilter } = useLedgerFilter();
  return (
    <button
      type="button"
      onClick={() => setFilter({ ...NO_FILTER, categoryIds: ['market'] })}
    >
      Só mercado
    </button>
  );
}

function showOnlyMarket() {
  const view = renderUi(
    <LedgerFilterProvider>
      <OnlyMarket />
      <MonthPage month="2026-12" onMonth={vi.fn()} />
    </LedgerFilterProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Só mercado' }));
  return view;
}

const stat = (label: string) =>
  screen.getByText(label).closest('section') as HTMLElement;

const card = (title: string) =>
  screen
    .getByRole('heading', { level: 2, name: title })
    .closest('section') as HTMLElement;

describe('MonthPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 15));
  });
  afterEach(() => vi.useRealTimers());

  it('sums the month and what was accumulated until it', () => {
    const { container } = show();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Visão mensal' }),
    ).toBeVisible();
    expect(screen.getByText('Dezembro 2026')).toBeVisible();
    expect(
      within(card('Gastos por categoria')).getByText('R$ 2.150,00'),
    ).toBeVisible();
    expect(
      screen.getByText('R$ 3.000,00', { selector: 'p span' }),
    ).toBeVisible();
    expect(stat('Saldo do mês')).toHaveTextContent('R$ 850,00');
    expect(
      container.querySelector('.dunari-figure[data-size="xl"]'),
    ).toHaveTextContent('R$ 1.050,00');
  });

  it('shows what is left before and after what the goals plan', () => {
    show({
      goals: [
        goal({ fixedCents: 20000 }),
        goal({ id: 'g2', fixedCents: 0, percentBps: 1000 }),
      ],
      contributions: [contribution({ goalId: 'g2', amountCents: 10000 })],
    });

    const before = stat('Saldo do mês');
    const after = stat('Sobra depois das metas');
    expect(before).toHaveTextContent('R$ 850,00');
    expect(before).toHaveTextContent('Antes das metas');
    expect(after).toHaveTextContent('R$ 350,00');
    expect(after).toHaveTextContent('R$ 500,00 reservados para 2 metas');
  });

  it('takes the goals from the whole balance while the ledger is filtered', () => {
    space.current = spaceValue({
      expenses: EXPENSES,
      incomes: INCOMES,
      goals: [goal()],
      contributions: [contribution({ amountCents: 20000 })],
    }) as never;
    showOnlyMarket();

    expect(stat('Saldo do mês')).not.toHaveTextContent('R$ 850,00');
    expect(stat('Sobra depois das metas')).toHaveTextContent('R$ 350,00');
  });

  it('keeps the balance when the month has no goals', () => {
    show();

    const after = stat('Sobra depois das metas');
    expect(after).toHaveTextContent('R$ 850,00');
    expect(after).toHaveTextContent('Nenhuma meta neste mês');
  });

  it('marks the month on screen in the accumulated line', () => {
    const { container } = show({}, '2026-06');

    const marker = container.querySelector<HTMLElement>('.dunari-area-marker');
    const x = marker?.style.getPropertyValue('--x') ?? '';
    expect(parseFloat(x)).toBeCloseTo(45.4545, 3);
  });

  it('paints a negative accumulated balance and leaves zero neutral', () => {
    const { container, unmount } = show({ incomes: [] });
    const figure = () =>
      container.querySelector('.dunari-figure[data-size="xl"]');

    expect(figure()).toHaveTextContent('-R$ 3.950,00');
    expect(figure()).toHaveAttribute('data-tone', 'negative');
    unmount();

    const empty = show({ expenses: [], incomes: [] });
    expect(
      empty.container.querySelector('.dunari-figure[data-size="xl"]'),
    ).not.toHaveAttribute('data-tone');
  });

  it('lists the five largest expenses of the month', () => {
    show();

    const biggest = within(card('Maiores gastos'));
    expect(
      biggest.getAllByRole('button').map((row) => row.textContent),
    ).toEqual([
      'AluguelTodo mêsR$\u00a01.800,00',
      'FeiraÀ vistaR$\u00a0200,00',
      'CaféÀ vistaR$\u00a050,00',
      'InternetÀ vistaR$\u00a040,00',
      'GásÀ vistaR$\u00a030,00',
    ]);
  });

  it('splits the month by who spent, with a fixed colour per person', () => {
    show({ space: SHARED });

    const rows = within(card('Quem gastou')).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Paul AtreidesR$\u00a01.800,0084%',
      'ChaniR$\u00a0200,009%',
      'Os doisR$\u00a0150,007%',
    ]);
    expect(rows.map((row) => row.querySelector('i')?.style.background)).toEqual(
      [
        'var(--dunari-category-copper)',
        'var(--dunari-category-sand)',
        'var(--dunari-category-teal)',
      ],
    );
    expect(
      within(card('Maiores gastos')).getAllByRole('button')[0],
    ).toHaveTextContent('Aluguel');
  });

  it('totals the month by what it was paid with, and has no card when nothing says it', () => {
    const view = show();
    expect(screen.queryByText('Por conta e cartão')).toBeNull();
    view.unmount();

    show({
      space: SHARED,
      paymentMethods: METHODS,
      expenses: [
        expense({ id: 'a', totalCents: 30000, paidWithId: 'card' }),
        expense({ id: 'b', totalCents: 10000, paidWithId: 'pix' }),
        expense({ id: 'c', totalCents: 50000 }),
      ],
    });
    expect(
      within(card('Por conta e cartão'))
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual(['Nubank · ChaniR$\u00a0300,0075%', 'PixR$\u00a0100,0025%']);
  });

  it('leaves what was bought on a card out of the next bill', () => {
    show({
      paymentMethods: METHODS,
      expenses: [
        expense({
          id: 'a',
          name: 'Academia',
          kind: 'RECURRING',
          day: 18,
          paidWithId: 'card',
        }),
        expense({
          id: 'b',
          name: 'Luz',
          kind: 'RECURRING',
          day: 22,
          paidWithId: 'pix',
        }),
      ],
    });
    const due = within(card('Próximo pagamento'));
    expect(due.getByText('Luz')).toBeVisible();
    expect(due.queryByText('Academia')).toBeNull();
  });

  it('says when the next bill is due and what carries over', () => {
    show();

    const due = within(card('Próximo pagamento'));
    expect(due.getByText('Aluguel')).toBeVisible();
    expect(due.getByText('Vence em 5 dias (20/12)')).toBeVisible();
    const carried = within(card('Segue no mês que vem'));
    expect(carried.getByText('R$ 1.800,00')).toBeVisible();
    expect(carried.getByText('1 lançamento em janeiro 2027')).toBeVisible();
  });

  it('shows the incomes of the month and whose they are', () => {
    show({
      space: SHARED,
      incomes: [income({ id: 'dec', memberId: 'chani' })],
    });

    const incomes = within(card('Entradas do mês'));
    expect(incomes.getByRole('button', { name: /Salário/ })).toHaveTextContent(
      'SalárioChaniR$ 5.000,00',
    );
  });

  it('says so when the month has nothing', () => {
    show({ expenses: [], incomes: [] });

    expect(screen.getAllByText('Nenhum gasto neste mês.')).toHaveLength(2);
    expect(screen.getByText('Nenhuma entrada neste mês.')).toBeVisible();
    expect(
      screen.getByText('Nenhuma conta com dia de vencimento.'),
    ).toBeVisible();
  });

  it('steps the month, and adds incomes only through the new entry', () => {
    const { onMonth } = show();

    fireEvent.click(screen.getByRole('button', { name: 'Mês seguinte' }));
    expect(onMonth).toHaveBeenCalledWith('2027-01');
    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
    expect(onMonth).toHaveBeenCalledWith('2026-11');

    expect(
      screen.queryByRole('button', { name: 'Adicionar entrada' }),
    ).toBeNull();
  });

  it('opens an expense to edit from the list', async () => {
    show();

    fireEvent.click(screen.getByRole('button', { name: /Feira/ }));

    await screen.findByRole('dialog', { name: 'Editar gasto' });
    expect(screen.getByLabelText('Nome')).toHaveValue('Feira');
  });

  it('restarts the accumulated balance from the opening balance', () => {
    const { container } = show({
      openingBalances: [
        { id: 'o1', month: '2026-12', amountCents: 1000000, deleted: false },
      ],
    });

    expect(
      container.querySelector('.dunari-hero .dunari-figure'),
    ).toHaveTextContent('R$ 10.850,00');
  });

  it('leaves the opening balance out while the ledger is filtered', () => {
    space.current = spaceValue({
      expenses: EXPENSES,
      incomes: INCOMES,
      openingBalances: [
        { id: 'o1', month: '2026-12', amountCents: 1000000, deleted: false },
      ],
    }) as never;
    const { container } = showOnlyMarket();

    expect(
      container.querySelector('.dunari-hero .dunari-figure'),
    ).toHaveTextContent('R$ 4.800,00');
  });

  it('opens the opening balance from the accumulated card', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Saldo inicial' }));

    expect(
      await screen.findByRole('dialog', { name: 'Saldo inicial' }),
    ).toBeVisible();
  });

  it('shows the featured objective, and no card without one', () => {
    show();
    expect(screen.queryByRole('heading', { name: 'Objetivo' })).toBeNull();

    show({
      objectives: [
        {
          id: 'trip',
          name: 'Viagem',
          targetCents: 1000000,
          featured: true,
          deleted: false,
        },
      ],
      deposits: [
        {
          id: 'd1',
          objectiveId: 'trip',
          month: '2026-11',
          amountCents: 250000,
          deleted: false,
        },
      ],
    });
    const objective = within(card('Objetivo'));
    expect(objective.getByText('Viagem')).toBeVisible();
    expect(objective.getByText('R$ 2.500,00 de R$ 10.000,00')).toBeVisible();
    expect(objective.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '25',
    );
  });
});
