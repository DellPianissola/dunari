import { fireEvent, screen } from '@testing-library/react-native';
import { monthBudgets } from '@dunari/core/lib/budgets';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { freezeToday, THIS_MONTH } from '../../testing/clock';
import { renderScreen } from '../../testing/render';
import { choose } from '../../testing/select';
import { budgetView, goalView, spaceValue } from '../../testing/space';
import { BudgetSheet } from './BudgetSheet';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const MONTH = THIS_MONTH;
const space = spaceValue({ budgets: [budgetView()] });
const [home] = monthBudgets(space, MONTH);
const button = (name: string) => screen.getByRole('button', { name });

freezeToday();
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useSpace).mockReturnValue(space);
});

describe('BudgetSheet', () => {
  it('sets the limit of a category without one, for this month alone', async () => {
    const onClose = jest.fn();
    await renderScreen(
      <BudgetSheet visible row={null} month={MONTH} onClose={onClose} />,
    );
    expect(screen.getByText('Novo limite')).toBeOnTheScreen();
    expect(button('Informe o limite')).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Valor fixo'), '800,00');
    await fireEvent.press(button('Salvar limite'));
    expect(space.setBudget).toHaveBeenCalledWith(
      {
        categoryId: 'market',
        fixedCents: 80000,
        percentBps: 0,
        endMonth: MONTH,
      },
      MONTH,
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('takes a share of the incomes as the limit', async () => {
    await renderScreen(
      <BudgetSheet visible row={null} month={MONTH} onClose={jest.fn()} />,
    );
    await fireEvent.changeText(screen.getByLabelText('% das entradas'), '120');
    expect(button('Parte das entradas entre 0,01 e 100')).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('% das entradas'), '15');
    await fireEvent.press(button('Salvar limite'));
    expect(space.setBudget).toHaveBeenCalledWith(
      expect.objectContaining({ fixedCents: 0, percentBps: 1500 }),
      MONTH,
    );
  });

  it('holds the shares of goals and limits within the whole of the incomes', async () => {
    jest.mocked(useSpace).mockReturnValue(
      spaceValue({
        goals: [goalView({ fixedCents: 0, percentBps: 6000 })],
        budgets: [budgetView({ fixedCents: 0, percentBps: 3000 })],
      }),
    );
    await renderScreen(
      <BudgetSheet visible row={null} month={MONTH} onClose={jest.fn()} />,
    );
    await fireEvent.changeText(screen.getByLabelText('% das entradas'), '20');
    expect(button('Só restam 10% das entradas')).toBeDisabled();
  });

  it('lasts up to a chosen month', async () => {
    await renderScreen(
      <BudgetSheet visible row={null} month={MONTH} onClose={jest.fn()} />,
    );
    await fireEvent.changeText(screen.getByLabelText('Valor fixo'), '800,00');
    await fireEvent.press(screen.getByRole('radio', { name: 'Até outro mês' }));
    await choose('Último mês', 'Março 2027');
    await fireEvent.press(button('Salvar limite'));

    expect(space.setBudget).toHaveBeenCalledWith(
      expect.objectContaining({ endMonth: '2027-03' }),
      MONTH,
    );
  });

  it('loads the limit being edited and takes it away', async () => {
    await renderScreen(
      <BudgetSheet visible row={home} month={MONTH} onClose={jest.fn()} />,
    );
    expect(screen.getByText('Editar limite: Moradia')).toBeOnTheScreen();
    expect(screen.getByLabelText('Valor fixo')).toHaveProp('value', '2.500,00');
    expect(screen.getByRole('radio', { name: 'Todo mês' })).toBeChecked();
    expect(screen.queryByRole('combobox', { name: /^Categoria/ })).toBeNull();

    await fireEvent.press(button('Tirar limite'));
    await fireEvent.press(button('Tirar'));
    expect(space.clearBudget).toHaveBeenCalledWith(home.budget, MONTH);
  });

  it('says that a month that has passed changes alone', async () => {
    const earlier = spaceValue({
      budgets: [budgetView({ startMonth: '2026-10' })],
    });
    jest.mocked(useSpace).mockReturnValue(earlier);
    const [row] = monthBudgets(earlier, '2026-11');
    await renderScreen(
      <BudgetSheet visible row={row} month="2026-11" onClose={jest.fn()} />,
    );
    expect(screen.getByText(/muda só em novembro 2026/)).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Todo mês' })).toBeNull();
  });
});
