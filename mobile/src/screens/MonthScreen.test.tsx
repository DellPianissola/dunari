import { fireEvent, screen } from '@testing-library/react-native';
import { LedgerFilterProvider } from '@dunari/core/sync/ledgerFilter';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { freezeToday, THIS_MONTH } from '../../testing/clock';
import { filterBy } from '../../testing/filters';
import { renderScreen } from '../../testing/render';
import {
  budgetView,
  contributionView,
  depositView,
  expenseView,
  goalView,
  incomeView,
  METHODS,
  objectiveView,
  SOLO_SPACE,
  spaceValue,
} from '../../testing/space';
import { MonthScreen } from './MonthScreen';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

freezeToday();

const rent = expenseView({ day: null });
const market = expenseView({
  id: 'expense-2',
  name: 'Feira',
  categoryId: 'market',
  kind: 'ONE_OFF',
  totalCents: 30000,
  spentById: 'bia',
  day: null,
});
const power = expenseView({
  id: 'expense-3',
  name: 'Luz',
  kind: 'ONE_OFF',
  totalCents: 20000,
  spentById: 'bia',
  day: null,
});
const onEditExpense = jest.fn();
const onOpening = jest.fn();
const onAddBudget = jest.fn();
const onEditBudget = jest.fn();

const show = async (patch: Parameters<typeof spaceValue>[0]) => {
  jest.mocked(useSpace).mockReturnValue(
    spaceValue({
      expenses: [market, power, rent],
      incomes: [incomeView()],
      ...patch,
    }),
  );
  await renderScreen(
    <LedgerFilterProvider>
      <MonthScreen
        month={THIS_MONTH}
        onMonth={jest.fn()}
        onAddIncome={jest.fn()}
        onEditIncome={jest.fn()}
        onEditExpense={onEditExpense}
        onOpening={onOpening}
        onAddBudget={onAddBudget}
        onEditBudget={onEditBudget}
      />
    </LedgerFilterProvider>,
  );
};

const headers = () =>
  screen.getAllByRole('header').map((header) => header.props.children);

beforeEach(() => {
  onEditExpense.mockClear();
});

describe('MonthScreen', () => {
  it('shows what was used of each limit and opens it for editing', async () => {
    await show({ budgets: [budgetView()] });

    expect(headers()).toContain('Limites do mês');
    expect(screen.getByText('Usado R$\u00a02.370,00')).toBeOnTheScreen();
    expect(screen.getByText('Restam R$\u00a0130,00')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Moradia, R$\u00a02.500,00'));
    expect(onEditBudget).toHaveBeenCalledWith(
      expect.objectContaining({ usedCents: 237000, over: false }),
    );

    await fireEvent.press(
      screen.getByRole('button', { name: 'Definir limite' }),
    );
    expect(onAddBudget).toHaveBeenCalled();
  });

  it('says how far a category went past its limit', async () => {
    await show({ budgets: [budgetView({ fixedCents: 200000 })] });
    expect(screen.getByText('Passou R$\u00a0370,00')).toBeOnTheScreen();
  });

  it('splits the month by who spent in a shared space', async () => {
    await show({});

    expect(headers()).toContain('Quem gastou');
    expect(headers()).not.toContain('Maiores gastos');
    expect(screen.getByText('81%').parent).toHaveStyle({
      backgroundColor: '#21666C',
    });
    expect(screen.getByText('19%').parent).toHaveStyle({
      backgroundColor: '#8D7142',
    });
    expect(screen.getByText('Os dois')).toBeOnTheScreen();
    expect(screen.getByText('Bia')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Salário, Ana, R$ 6.500,00'),
    ).toBeOnTheScreen();
  });

  it('lists the biggest expenses when the space has a single person', async () => {
    await show({ space: SOLO_SPACE });

    expect(headers()).toContain('Maiores gastos');
    expect(headers()).not.toContain('Quem gastou');
    expect(screen.getByLabelText('Salário, R$ 6.500,00')).toBeOnTheScreen();

    await fireEvent.press(
      screen.getByLabelText('Aluguel, Todo mês, R$ 2.170,00'),
    );
    expect(onEditExpense).toHaveBeenCalledWith(rent);
    expect(
      screen
        .getAllByLabelText(/À vista|Todo mês/)
        .map((row) => row.props.accessibilityLabel),
    ).toEqual([
      'Aluguel, Todo mês, R$\u00a02.170,00',
      'Feira, À vista, R$\u00a0300,00',
      'Luz, À vista, R$\u00a0200,00',
    ]);
  });

  it('has no card by account and card while no expense of the month says what paid it', async () => {
    await show({ paymentMethods: METHODS });
    expect(screen.queryByText('Por conta e cartão')).toBeNull();
  });

  it('has the card by account and card once an expense says what paid it', async () => {
    await show({
      paymentMethods: METHODS,
      expenses: [{ ...market, paidWithId: 'card' }],
    });
    expect(screen.getByText('Por conta e cartão')).toBeOnTheScreen();
  });

  it('shows the totals of the month', async () => {
    await show({});

    expect(screen.getByLabelText('Entradas, R$ 6.500,00')).toBeOnTheScreen();
    expect(screen.getByLabelText('Gastos, R$ 2.670,00')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Saldo do mês, R$ 3.830,00'),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('image', { name: 'Gastos por categoria' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Saldo acumulado, Mês a mês'),
    ).toBeOnTheScreen();
  });

  it('shows the whole balance as what is left in a month without goals', async () => {
    await show({});
    expect(
      screen.getByLabelText('Sobra depois das metas, R$ 3.830,00'),
    ).toBeOnTheScreen();
  });

  it('takes the goals out of the whole balance, whatever the filter', async () => {
    await show({
      goals: [goalView()],
      contributions: [contributionView()],
    });
    await filterBy('Categoria', 'Mercado');

    expect(screen.getByLabelText('Gastos, R$ 300,00')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Sobra depois das metas, R$ 3.530,00'),
    ).toBeOnTheScreen();
  });

  it('opens the opening balance and restarts the accumulated balance from it', async () => {
    await show({
      expenses: [],
      incomes: [],
      openingBalances: [
        { id: 'o1', month: THIS_MONTH, amountCents: -150000, deleted: false },
      ],
    });

    expect(screen.getByText('-R$ 1.500,00')).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole('button', { name: 'Saldo inicial' }),
    );
    expect(onOpening).toHaveBeenCalledTimes(1);
  });

  it('shows the featured objective, and no card without one', async () => {
    await show({});
    expect(headers()).not.toContain('Objetivo');

    await show({ objectives: [objectiveView()], deposits: [depositView()] });
    expect(headers()).toContain('Objetivo');
    expect(
      screen.getByText('Viagem · R$ 2.500,00 de R$ 10.000,00'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('progressbar', { name: 'Viagem' })).toHaveProp(
      'accessibilityValue',
      { min: 0, max: 100, now: 25 },
    );
  });
});
