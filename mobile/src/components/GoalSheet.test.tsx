import { fireEvent, screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { renderScreen } from '../../testing/render';
import { goalView, incomeView, spaceValue } from '../../testing/space';
import { GoalSheet } from './GoalSheet';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const MONTH = '2026-12';
const space = spaceValue({ incomes: [incomeView()] });
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useSpace).mockReturnValue(space);
});

describe('GoalSheet', () => {
  it('names what is missing, previews the month and saves the new goal', async () => {
    const onClose = jest.fn();
    await renderScreen(
      <GoalSheet visible goal={null} month={MONTH} onClose={onClose} />,
    );
    expect(screen.getByText('Nova meta')).toBeOnTheScreen();
    expect(button('Informe o nome')).toBeDisabled();
    expect(screen.getByText('O valor do mês aparece aqui.')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Nome'), ' Reserva ');
    expect(button('Informe quanto por mês')).toBeDisabled();

    await fireEvent.changeText(
      screen.getByLabelText('Valor fixo por mês'),
      '500',
    );
    await fireEvent.changeText(
      screen.getByLabelText('Parte das entradas (%)'),
      '10',
    );
    expect(screen.getByLabelText('Neste mês, R$ 1.150,00')).toBeOnTheScreen();

    await fireEvent.press(button('Salvar meta'));
    expect(space.saveGoal).toHaveBeenCalledWith(
      null,
      {
        name: 'Reserva',
        fixedCents: 50000,
        percentBps: 1000,
        startMonth: MONTH,
        endMonth: null,
      },
      MONTH,
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('refuses a share of the incomes above the whole', async () => {
    await renderScreen(
      <GoalSheet visible goal={null} month={MONTH} onClose={jest.fn()} />,
    );
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Reserva');
    await fireEvent.changeText(
      screen.getByLabelText('Parte das entradas (%)'),
      '120',
    );

    expect(button('Parte das entradas entre 0,01 e 100')).toBeDisabled();
  });

  it('loads the goal being edited and keeps the month it started', async () => {
    const goal = goalView();
    await renderScreen(
      <GoalSheet visible goal={goal} month={MONTH} onClose={jest.fn()} />,
    );
    expect(screen.getByText('Editar meta')).toBeOnTheScreen();
    expect(screen.getByLabelText('Valor fixo por mês').props.value).toBe(
      '500,00',
    );
    expect(screen.getByLabelText('Parte das entradas (%)').props.value).toBe(
      '10',
    );

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Viagem');
    await fireEvent.press(button('Salvar meta'));
    expect(space.saveGoal).toHaveBeenCalledWith(
      goal,
      expect.objectContaining({ name: 'Viagem', startMonth: goal.startMonth }),
      MONTH,
    );
  });

  it('ends the goal only after saying what that does and a second tap', async () => {
    const onClose = jest.fn();
    const goal = goalView();
    await renderScreen(
      <GoalSheet visible goal={goal} month={MONTH} onClose={onClose} />,
    );

    await fireEvent.press(button('Encerrar meta'));
    expect(space.endGoal).not.toHaveBeenCalled();
    expect(
      screen.getByText(/A meta para de valer a partir deste mês/),
    ).toBeOnTheScreen();

    await fireEvent.press(button('Encerrar'));
    expect(space.endGoal).toHaveBeenCalledWith(goal, MONTH);
    expect(onClose).toHaveBeenCalled();
  });
});
