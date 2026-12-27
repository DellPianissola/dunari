import { fireEvent, screen, within } from '@testing-library/react-native';
import { LedgerFilterProvider } from '@dunari/core/sync/ledgerFilter';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { freezeToday, THIS_MONTH } from '../../testing/clock';
import { filterBy } from '../../testing/filters';
import { renderScreen } from '../../testing/render';
import {
  budgetView,
  expenseView,
  incomeView,
  SOLO_SPACE,
  spaceValue,
} from '../../testing/space';
import { SCREEN_SCROLL_ID, SCREEN_STICKY_ID } from '../components/ScreenScroll';
import { EntriesScreen } from './EntriesScreen';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

freezeToday();

const rent = expenseView();
const gym = expenseView({ id: 'gym', name: 'Academia', totalCents: 10000 });
const market = expenseView({
  id: 'market',
  name: 'Feira',
  categoryId: 'market',
  kind: 'ONE_OFF',
  totalCents: 30000,
  spentById: 'bia',
  day: null,
});

const onAddExpense = jest.fn();
const onEditExpense = jest.fn();
const onAddBudget = jest.fn();
const onEditBudget = jest.fn();

const show = async (patch: Parameters<typeof spaceValue>[0] = {}) => {
  jest.mocked(useSpace).mockReturnValue(
    spaceValue({
      expenses: [rent, gym, market],
      incomes: [incomeView()],
      ...patch,
    }),
  );
  await renderScreen(
    <LedgerFilterProvider>
      <EntriesScreen
        month={THIS_MONTH}
        onMonth={jest.fn()}
        onAddExpense={onAddExpense}
        onEditExpense={onEditExpense}
        onAddIncome={jest.fn()}
        onEditIncome={jest.fn()}
        onAddBudget={onAddBudget}
        onEditBudget={onEditBudget}
      />
    </LedgerFilterProvider>,
  );
};

const pinned = () => within(screen.getByTestId(SCREEN_STICKY_ID));
const names = () =>
  screen
    .getAllByText(/^(Aluguel|Academia|Feira)$/)
    .map((node) => node.children[0]);

describe('EntriesScreen', () => {
  it('sets and opens the limits of the month', async () => {
    await show({ budgets: [budgetView()] });
    expect(screen.getByText('Usado R$\u00a02.270,00')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Moradia, R$\u00a02.500,00'));
    expect(onEditBudget).toHaveBeenCalledWith(
      expect.objectContaining({ usedCents: 227000 }),
    );
    await fireEvent.press(
      screen.getByRole('button', { name: 'Definir limite' }),
    );
    expect(onAddBudget).toHaveBeenCalled();
  });

  it('shows day, category and who spent on each expense', async () => {
    await show();

    expect(
      screen.getByLabelText('Dia 05, Aluguel, Moradia · Os dois, R$ 2.170,00'),
    ).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByLabelText('Feira, Mercado · Bia, R$ 300,00'),
    );
    expect(onEditExpense).toHaveBeenCalledWith(market);
  });

  it('leaves out who spent in a space of one', async () => {
    await show({ space: SOLO_SPACE });
    expect(screen.getAllByText('Moradia')).toHaveLength(2);
  });

  it('keeps the count, the total and the order on top', async () => {
    await show();
    expect(
      pinned().getByLabelText('Dezembro · 3 lançamentos, R$ 2.570,00'),
    ).toBeOnTheScreen();
    expect(
      pinned().getByRole('button', { name: 'Ordenar por: Primeiros dias' }),
    ).toBeOnTheScreen();
  });

  it('lets the month and the filters scroll away and pins one line', async () => {
    await show();
    expect(pinned().queryByText('Dezembro 2026')).toBeNull();
    expect(pinned().queryByLabelText('Filtros')).toBeNull();
    expect(
      screen.getByTestId(SCREEN_SCROLL_ID).props.stickyHeaderIndices,
    ).toEqual([1]);

    await fireEvent.press(pinned().getByRole('button', { name: 'Novo gasto' }));
    expect(onAddExpense).toHaveBeenCalledTimes(1);
  });

  it('counts only what the filters leave', async () => {
    await show();
    await filterBy('Categoria', 'Mercado');
    expect(
      pinned().getByLabelText('Dezembro · 1 lançamento, R$ 300,00'),
    ).toBeOnTheScreen();
  });

  it('orders inside each group as picked', async () => {
    await show();
    expect(names()).toEqual(['Academia', 'Aluguel', 'Feira']);

    await fireEvent.press(screen.getByLabelText('Ordenar por: Primeiros dias'));
    expect(screen.getByRole('radio', { name: 'Primeiros dias' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Maior valor' }));

    expect(names()).toEqual(['Aluguel', 'Academia', 'Feira']);
    expect(screen.getByLabelText('Ordenar por: Maior valor')).toBeOnTheScreen();
  });

  it('folds a group and keeps its total in sight', async () => {
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Todo mês' }));
    expect(names()).toEqual(['Feira']);
    expect(screen.getByText('R$ 2.270,00')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Todo mês' }));
    expect(names()).toEqual(['Academia', 'Aluguel', 'Feira']);
  });

  it('opens a folded group left alone without a heading', async () => {
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Só deste mês' }));
    expect(screen.queryByText('Feira')).toBeNull();

    await filterBy('Categoria', 'Mercado');
    expect(screen.getByText('Feira')).toBeOnTheScreen();
  });

  it('has no group heading when there is only one', async () => {
    await show({ expenses: [rent, gym] });
    expect(screen.queryByRole('header', { name: 'Todo mês' })).toBeNull();
    expect(screen.getAllByText('Moradia · Todo mês · Os dois')).toHaveLength(2);
  });
});
