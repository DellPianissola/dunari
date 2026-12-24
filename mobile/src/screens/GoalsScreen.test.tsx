import { fireEvent, screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { THIS_MONTH } from '../../testing/clock';
import { inScreen, renderScreen } from '../../testing/render';
import {
  contributionView,
  depositView,
  expenseView,
  goalView,
  incomeView,
  objectiveView,
  spaceValue,
} from '../../testing/space';
import { barSunk } from '../components/charts/MonthBars';
import { GoalsScreen } from './GoalsScreen';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const goal = goalView();
const onAddGoal = jest.fn();
const onEditGoal = jest.fn();
const onMonth = jest.fn();
const onAddObjective = jest.fn();
const onEditObjective = jest.fn();
const onDeposit = jest.fn();
const DONE = 'Quanto você já separou: Reserva';

const goalsScreen = () => (
  <GoalsScreen
    month={THIS_MONTH}
    onMonth={onMonth}
    onAddGoal={onAddGoal}
    onEditGoal={onEditGoal}
    onAddObjective={onAddObjective}
    onEditObjective={onEditObjective}
    onDeposit={onDeposit}
  />
);

const show = async (patch: Parameters<typeof spaceValue>[0] = {}) => {
  const space = spaceValue({
    goals: [goal],
    contributions: [contributionView()],
    incomes: [incomeView()],
    expenses: [expenseView({ kind: 'ONE_OFF', startMonth: THIS_MONTH })],
    ...patch,
  });
  jest.mocked(useSpace).mockReturnValue(space);
  await renderScreen(goalsScreen());
  return space;
};

beforeEach(() => jest.clearAllMocks());

describe('GoalsScreen', () => {
  it('shows what was planned, what was saved and what is left of the month', async () => {
    await show();

    expect(screen.getByLabelText('Planejado, R$ 1.150,00')).toBeOnTheScreen();
    expect(screen.getByLabelText('Guardado, R$ 300,00')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Sobra depois das metas, R$ 3.180,00'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Metas do mês')).toBeOnTheScreen();
    expect(screen.getAllByText('26%')).toHaveLength(2);
    expect(screen.getByText('Falta R$ 850,00')).toBeOnTheScreen();
    expect(screen.getByRole('progressbar', { name: 'Reserva' })).toHaveProp(
      'accessibilityValue',
      { min: 0, max: 100, now: 26 },
    );
    expect(screen.getByLabelText(DONE).props.value).toBe('300,00');
  });

  it('leaves the ledger filter out', async () => {
    await show();

    expect(screen.queryByLabelText('Buscar por nome')).toBeNull();
  });

  it('saves what was typed as put aside', async () => {
    const space = await show();

    await fireEvent.changeText(screen.getByLabelText(DONE), '450');
    await fireEvent(screen.getByLabelText(DONE), 'endEditing');

    expect(space.setGoalDone).toHaveBeenCalledWith(goal.id, THIS_MONTH, 45000);
  });

  it('puts the saved amount back when what was typed is not an amount', async () => {
    const space = await show();

    await fireEvent.changeText(screen.getByLabelText(DONE), 'abc');
    await fireEvent(screen.getByLabelText(DONE), 'endEditing');

    expect(space.setGoalDone).not.toHaveBeenCalled();
    expect(screen.getByLabelText(DONE).props.value).toBe('300,00');
  });

  it('saves what was typed when the screen goes away before the field is left', async () => {
    const space = await show();

    await fireEvent.changeText(screen.getByLabelText(DONE), '450');
    await screen.unmount();

    expect(space.setGoalDone).toHaveBeenCalledTimes(1);
    expect(space.setGoalDone).toHaveBeenCalledWith(goal.id, THIS_MONTH, 45000);
  });

  it('takes a value that arrives while the field has the focus, without saving over it', async () => {
    const space = await show();
    await fireEvent(screen.getByLabelText(DONE), 'focus');
    jest.mocked(useSpace).mockReturnValue({
      ...space,
      contributions: [contributionView({ amountCents: 40000 })],
    });
    await screen.rerender(inScreen(goalsScreen()));

    expect(screen.getByLabelText(DONE).props.value).toBe('400,00');
    await fireEvent(screen.getByLabelText(DONE), 'endEditing');
    await screen.unmount();
    expect(space.setGoalDone).not.toHaveBeenCalled();
  });

  it('saves once when the field was left before the screen goes away', async () => {
    const space = await show();

    await fireEvent.changeText(screen.getByLabelText(DONE), '450');
    await fireEvent(screen.getByLabelText(DONE), 'endEditing');
    await screen.unmount();

    expect(space.setGoalDone).toHaveBeenCalledTimes(1);
  });

  it('marks the goal as met with the amount of the month', async () => {
    const space = await show();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Marcar como cumprida: Reserva' }),
    );

    expect(space.setGoalDone).toHaveBeenCalledWith(goal.id, THIS_MONTH, 115000);
  });

  it('says the goal is met and offers nothing more to mark', async () => {
    await show({ contributions: [contributionView({ amountCents: 115000 })] });

    expect(screen.getByText('Meta cumprida')).toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: 'Marcar como cumprida: Reserva' }),
    ).toBeNull();
  });

  it('opens the goal of a row and a new one', async () => {
    await show();

    await fireEvent.press(
      screen.getByLabelText(
        'Reserva, R$ 500,00 + 10% das entradas, R$ 1.150,00',
      ),
    );
    expect(onEditGoal).toHaveBeenCalledWith(goal);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Adicionar meta' }),
    );
    expect(onAddGoal).toHaveBeenCalled();
  });

  it('explains goals when the month has none', async () => {
    await show({ goals: [goalView({ endMonth: '2026-11' })] });

    expect(screen.getByText('Nenhuma meta neste mês')).toBeOnTheScreen();
    expect(screen.queryByText(/O que guardar/)).toBeNull();
    await fireEvent.press(
      screen.getByRole('button', { name: 'Informação: Metas do mês' }),
    );
    expect(screen.getByText(/O que guardar todo mês/)).toBeOnTheScreen();
    expect(screen.queryByText('0%')).toBeNull();
  });

  it('draws the year with what was planned and what was saved', async () => {
    await show();

    expect(
      screen.getByLabelText('No ano, Planejado, Guardado'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('bar-2026-12-0')).toHaveStyle({
      transform: [{ translateY: barSunk(100) }],
    });
    expect(screen.getByTestId('bar-2026-12-1')).toHaveStyle({
      transform: [{ translateY: barSunk(26) }],
    });
    expect(screen.getByTestId('bar-2026-09-0')).toHaveStyle({
      transform: [{ translateY: barSunk(0) }],
    });
  });

  it('steps to the neighbour months', async () => {
    await show();

    await fireEvent.press(screen.getByLabelText('Mês seguinte'));
    expect(onMonth).toHaveBeenLastCalledWith('2027-01');
  });

  it('lists the objectives with what was saved over the target', async () => {
    const trip = objectiveView();
    await show({
      objectives: [
        objectiveView({ id: 'car', name: 'Carro', featured: false }),
        trip,
      ],
      deposits: [depositView()],
    });

    expect(
      screen.getByLabelText('Viagem, Em destaque, R$ 10.000,00'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Guardado R$ 2.500,00')).toBeOnTheScreen();
    expect(screen.getByText('Falta R$ 7.500,00')).toBeOnTheScreen();
    expect(screen.getByRole('progressbar', { name: 'Viagem' })).toHaveProp(
      'accessibilityValue',
      { min: 0, max: 100, now: 25 },
    );

    await fireEvent.press(
      screen.getByRole('button', { name: 'Aportar: Viagem' }),
    );
    expect(onDeposit).toHaveBeenCalledWith(trip);
    await fireEvent.press(screen.getByRole('button', { name: /^Viagem/ }));
    expect(onEditObjective).toHaveBeenCalledWith(trip);
    await fireEvent.press(
      screen.getByRole('button', { name: 'Adicionar objetivo' }),
    );
    expect(onAddObjective).toHaveBeenCalledTimes(1);
  });
});
