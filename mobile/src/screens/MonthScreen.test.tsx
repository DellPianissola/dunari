import { fireEvent, screen } from '@testing-library/react-native';
import { LedgerFilterProvider } from '@dunari/core/sync/ledgerFilter';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { freezeToday, THIS_MONTH } from '../../testing/clock';
import { renderScreen } from '../../testing/render';
import {
  contributionView,
  expenseView,
  goalView,
  incomeView,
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
        title="Visão mensal"
        month={THIS_MONTH}
        onMonth={jest.fn()}
        onAddIncome={jest.fn()}
        onEditIncome={jest.fn()}
        onEditExpense={onEditExpense}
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
      'Aluguel, Todo mês, R$ 2.170,00',
      'Feira, À vista, R$ 300,00',
      'Luz, À vista, R$ 200,00',
    ]);
  });

  it('shows the totals of the month', async () => {
    await show({});

    expect(screen.getByLabelText('Entradas, R$ 6.500,00')).toBeOnTheScreen();
    expect(screen.getByLabelText('Gastos, R$ 2.670,00')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Saldo do mês, R$ 3.830,00'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Gastos por categoria')).toBeOnTheScreen();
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
    await fireEvent.changeText(
      screen.getByLabelText('Buscar por nome'),
      'Feira',
    );

    expect(screen.getByLabelText('Gastos, R$ 300,00')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Sobra depois das metas, R$ 2.680,00'),
    ).toBeOnTheScreen();
  });
});
