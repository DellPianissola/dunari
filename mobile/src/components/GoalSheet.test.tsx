import { fireEvent, screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { freezeToday, THIS_MONTH } from '../../testing/clock';
import { renderScreen } from '../../testing/render';
import { choose } from '../../testing/select';
import { goalView, incomeView, spaceValue } from '../../testing/space';
import { GoalSheet } from './GoalSheet';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const MONTH = THIS_MONTH;
const space = spaceValue({ incomes: [incomeView()] });
const button = (name: string) => screen.getByRole('button', { name });

freezeToday();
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
    expect(screen.getByLabelText('Dezembro 2026, R$ 0,00')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Nome'), ' Reserva ');
    expect(button('Informe quanto por mês')).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Valor fixo'), '500,00');
    await fireEvent.changeText(screen.getByLabelText('% das entradas'), '10');
    expect(
      screen.getByLabelText('Dezembro 2026, R$ 1.150,00'),
    ).toBeOnTheScreen();

    await fireEvent.press(button('Salvar meta'));
    expect(space.saveGoal).toHaveBeenCalledWith(
      null,
      {
        name: 'Reserva',
        fixedCents: 50000,
        percentBps: 1000,
        startMonth: MONTH,
        endMonth: MONTH,
      },
      MONTH,
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('repeats a goal up to a chosen month', async () => {
    await renderScreen(
      <GoalSheet visible goal={null} month={MONTH} onClose={jest.fn()} />,
    );
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Casa');
    await fireEvent.changeText(screen.getByLabelText('Valor fixo'), '500,00');
    await fireEvent.press(screen.getByRole('radio', { name: 'Até outro mês' }));
    await choose('Último mês', 'Março 2027');
    await fireEvent.press(button('Salvar meta'));

    expect(space.saveGoal).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ endMonth: '2027-03' }),
      MONTH,
    );
  });

  it('says that a month that has passed changes alone', async () => {
    await renderScreen(
      <GoalSheet
        visible
        goal={goalView()}
        month="2026-11"
        onClose={jest.fn()}
      />,
    );

    expect(screen.getByText(/muda só em novembro 2026/)).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Todo mês' })).toBeNull();
    expect(button('Tirar deste mês')).toBeOnTheScreen();
  });

  it('refuses a share of the incomes above the whole', async () => {
    await renderScreen(
      <GoalSheet visible goal={null} month={MONTH} onClose={jest.fn()} />,
    );
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Reserva');
    await fireEvent.changeText(screen.getByLabelText('% das entradas'), '120');

    expect(button('Parte das entradas entre 0,01 e 100')).toBeDisabled();
  });

  it('loads the goal being edited and keeps the month it started', async () => {
    const goal = goalView();
    await renderScreen(
      <GoalSheet visible goal={goal} month={MONTH} onClose={jest.fn()} />,
    );
    expect(screen.getByText('Editar meta')).toBeOnTheScreen();
    expect(screen.getByLabelText('Valor fixo').props.value).toBe('500,00');
    expect(screen.getByLabelText('% das entradas').props.value).toBe('10');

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
