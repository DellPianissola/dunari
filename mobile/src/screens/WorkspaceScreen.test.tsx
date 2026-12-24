import { fireEvent, screen } from '@testing-library/react-native';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { useSpace, useSpaces } from '@dunari/core/sync/SpaceContext';
import { authValue, USER } from '../../testing/auth';
import { freezeToday, THIS_MONTH } from '../../testing/clock';
import { renderScreen } from '../../testing/render';
import {
  expenseView,
  incomeView,
  spacesValue,
  spaceValue,
} from '../../testing/space';
import { WorkspaceScreen } from './WorkspaceScreen';

jest.mock('@dunari/core/auth/AuthContext', () => ({
  useAuth: jest.fn(),
}));
jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
  useSpaces: jest.fn(),
}));

freezeToday();

const signOut = jest.fn();
const tab = (name: string) => screen.getByRole('tab', { name });

beforeEach(() => {
  jest.clearAllMocks();
  signOut.mockResolvedValue(undefined);
  jest.mocked(useSpaces).mockReturnValue(spacesValue());
  jest
    .mocked(useAuth)
    .mockReturnValue(authValue({ status: 'signedIn', user: USER, signOut }));
  jest.mocked(useSpace).mockReturnValue(
    spaceValue({
      expenses: [expenseView({ startMonth: THIS_MONTH })],
      incomes: [
        incomeView(),
        incomeView({ id: 'income-0', month: '2026-11', amountCents: 100000 }),
      ],
    }),
  );
});

describe('WorkspaceScreen', () => {
  it('opens in the month view with the numbers of the month', async () => {
    await renderScreen(<WorkspaceScreen />);

    expect(screen.getByText('Olá, Ana')).toBeOnTheScreen();
    expect(screen.getByText('Nossas Finanças')).toBeOnTheScreen();
    expect(tab('Visão mensal')).toBeSelected();
    expect(screen.getByText('Dezembro 2026')).toBeOnTheScreen();
    expect(screen.getByText('R$ 5.330,00')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Saldo do mês, R$ 4.330,00'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Salário, Ana, R$ 6.500,00'),
    ).toBeOnTheScreen();
  });

  it('keeps the month when the tab changes', async () => {
    await renderScreen(<WorkspaceScreen />);

    await fireEvent.press(screen.getByLabelText('Mês seguinte'));
    await fireEvent.press(tab('Lançamentos'));
    expect(screen.getByText('Janeiro 2027')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Aluguel, Todo mês · 05/01, R$ 2.170,00'),
    ).toBeOnTheScreen();

    await fireEvent.press(tab('Visão mensal'));
    expect(screen.getByText('Janeiro 2027')).toBeOnTheScreen();
  });

  it('keeps the year view on the year of the month and the month on the year chosen there', async () => {
    await renderScreen(<WorkspaceScreen />);

    await fireEvent.press(screen.getByLabelText('Mês seguinte'));
    await fireEvent.press(tab('Visão anual'));
    expect(screen.getByText('2027')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Ano anterior'));
    expect(screen.getByText('2026')).toBeOnTheScreen();

    await fireEvent.press(tab('Visão mensal'));
    expect(screen.getByText('Janeiro 2026')).toBeOnTheScreen();
  });

  it('keeps the filter when the tab changes', async () => {
    await renderScreen(<WorkspaceScreen />);
    await fireEvent.changeText(
      screen.getByLabelText('Buscar por nome'),
      'nada',
    );
    expect(
      screen.getByText('Nenhuma entrada com estes filtros.'),
    ).toBeOnTheScreen();

    await fireEvent.press(tab('Lançamentos'));
    expect(screen.getByLabelText('Buscar por nome').props.value).toBe('nada');
    expect(
      screen.getByText('Nenhum gasto com estes filtros.'),
    ).toBeOnTheScreen();

    await fireEvent.press(tab('Visão anual'));
    expect(screen.getByLabelText('Buscar por nome').props.value).toBe('nada');
  });

  it('opens the goals without the ledger filter and a new goal from there', async () => {
    await renderScreen(<WorkspaceScreen />);
    await fireEvent.press(screen.getByLabelText('Mês seguinte'));
    await fireEvent.press(tab('Metas'));

    expect(tab('Metas')).toBeSelected();
    expect(screen.getByText('Metas de Janeiro 2027')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Buscar por nome')).toBeNull();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Adicionar meta' }),
    );
    expect(screen.getByText('Nova meta')).toBeOnTheScreen();
    expect(screen.getByText('Neste mês · Janeiro 2027')).toBeOnTheScreen();
  });

  it('has a single way to add expenses, one or many', async () => {
    await renderScreen(<WorkspaceScreen />);
    await fireEvent.press(tab('Lançamentos'));
    expect(screen.queryByRole('button', { name: 'Lançar vários' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Novo gasto' }));
    expect(screen.getByText('Novos gastos · Dezembro 2026')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Adicionar gasto' }),
    ).toBeDisabled();
  });

  it('opens the expense of a row for editing', async () => {
    await renderScreen(<WorkspaceScreen />);
    await fireEvent.press(tab('Lançamentos'));
    await fireEvent.press(
      screen.getByLabelText('Aluguel, Todo mês · 05/12, R$ 2.170,00'),
    );

    expect(screen.getByText('Editar gasto')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nome').props.value).toBe('Aluguel');
  });

  it('says when the changes are waiting for a connection', async () => {
    jest.mocked(useSpace).mockReturnValue(spaceValue({ status: 'offline' }));
    await renderScreen(<WorkspaceScreen />);

    expect(
      screen.getByText(
        'Sem conexão. As mudanças serão enviadas quando ela voltar.',
      ),
    ).toBeOnTheScreen();
  });

  it('opens the categories from the account sheet', async () => {
    await renderScreen(<WorkspaceScreen />);
    await fireEvent.press(screen.getByLabelText('Conta'));
    await fireEvent.press(screen.getByRole('button', { name: 'Categorias' }));

    expect(
      screen.getByRole('button', { name: 'Adicionar categoria' }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Moradia' })).toBeOnTheScreen();
  });

  it('signs out from the account sheet', async () => {
    await renderScreen(<WorkspaceScreen />);
    await fireEvent.press(screen.getByLabelText('Conta'));

    expect(screen.getByText('ana@dunari.app')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
