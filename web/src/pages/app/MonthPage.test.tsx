import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expense, income, SHARED, spaceValue } from '../../../testing/fixtures';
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
    expect(screen.getByText('R$ 850,00')).toBeVisible();
    expect(
      container.querySelector('.dunari-figure[data-size="xl"]'),
    ).toHaveTextContent('R$ 1.050,00');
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

  it('lists the five largest expenses of someone alone in the space', () => {
    show();

    const biggest = within(card('Maiores gastos'));
    expect(
      biggest.getAllByRole('button').map((row) => row.textContent),
    ).toEqual([
      'AluguelTodo mêsR$ 1.800,00',
      'FeiraÀ vistaR$ 200,00',
      'CaféÀ vistaR$ 50,00',
      'InternetÀ vistaR$ 40,00',
      'GásÀ vistaR$ 30,00',
    ]);
  });

  it('splits the month by who spent, with a fixed colour per person', () => {
    show({ space: SHARED });

    const rows = within(card('Quem gastou')).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Paul AtreidesR$ 1.800,0084%',
      'ChaniR$ 200,009%',
      'Os doisR$ 150,007%',
    ]);
    expect(rows.map((row) => row.querySelector('i')?.style.background)).toEqual(
      [
        'var(--dunari-category-copper)',
        'var(--dunari-category-sand)',
        'var(--dunari-category-teal)',
      ],
    );
    expect(screen.queryByText('Maiores gastos')).toBeNull();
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

  it('steps the month and opens the forms', async () => {
    const { onMonth } = show();

    fireEvent.click(screen.getByRole('button', { name: 'Mês seguinte' }));
    expect(onMonth).toHaveBeenCalledWith('2027-01');
    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
    expect(onMonth).toHaveBeenCalledWith('2026-11');

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar entrada' }));
    expect(
      await screen.findByRole('dialog', { name: 'Nova entrada' }),
    ).toBeInTheDocument();
  });

  it('opens an expense to edit from the list', async () => {
    show();

    fireEvent.click(screen.getByRole('button', { name: /Feira/ }));

    await screen.findByRole('dialog', { name: 'Editar gasto' });
    expect(screen.getByLabelText('Nome')).toHaveValue('Feira');
  });
});
