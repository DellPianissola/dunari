import { fireEvent, screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { renderScreen } from '../../testing/render';
import { choose } from '../../testing/select';
import { expenseView, spaceValue } from '../../testing/space';
import { ExpenseSheet } from './ExpenseSheet';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const MONTH = '2026-12';

const space = spaceValue();
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useSpace).mockReturnValue(space);
});

describe('ExpenseSheet', () => {
  it('names what is missing on the disabled button and saves in cents', async () => {
    const onClose = jest.fn();
    const expense = expenseView({ kind: 'ONE_OFF' });
    await renderScreen(
      <ExpenseSheet
        visible
        expense={expense}
        month={MONTH}
        onClose={onClose}
      />,
    );
    await fireEvent.changeText(screen.getByLabelText('Valor'), '');
    expect(button('Informe o valor')).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Valor'), '1.200,50');
    await fireEvent.changeText(screen.getByLabelText('Nome'), '');
    expect(button('Informe o nome')).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Móveis');
    await choose('Quem gastou', 'Ana');
    await fireEvent.press(button('Salvar'));

    expect(space.saveExpense).toHaveBeenCalledWith(
      expense,
      expect.objectContaining({
        name: 'Móveis',
        spentById: 'ana',
        totalCents: 120050,
      }),
      MONTH,
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('does not ask again for the first installment of an expense already in installments', async () => {
    const expense = expenseView({
      kind: 'INSTALLMENT',
      totalCents: 100000,
      installments: 10,
      firstInstallment: 3,
    });
    await renderScreen(
      <ExpenseSheet
        visible
        expense={expense}
        month={MONTH}
        onClose={jest.fn()}
      />,
    );
    expect(screen.getByLabelText('Parcelas').props.value).toBe('10');
    expect(screen.queryByLabelText('Parcela deste mês')).toBeNull();

    await fireEvent.press(button('Salvar'));
    expect(space.saveExpense).toHaveBeenCalledWith(
      expense,
      expect.objectContaining({ installments: 10, firstInstallment: 3 }),
      MONTH,
    );
  });

  it('saves a recurring expense with the original and the month on screen', async () => {
    const expense = expenseView({ startMonth: '2026-03' });
    await renderScreen(
      <ExpenseSheet
        visible
        expense={expense}
        month={MONTH}
        onClose={jest.fn()}
      />,
    );

    await fireEvent.changeText(
      screen.getByLabelText('Valor por mês'),
      '2.300,00',
    );
    await fireEvent.press(button('Salvar'));
    expect(space.saveExpense).toHaveBeenCalledWith(
      expense,
      expect.objectContaining({ startMonth: '2026-03', totalCents: 230000 }),
      MONTH,
    );
  });

  it('removes only after a second tap', async () => {
    const onClose = jest.fn();
    const expense = expenseView();
    await renderScreen(
      <ExpenseSheet
        visible
        expense={expense}
        month={MONTH}
        onClose={onClose}
      />,
    );

    await fireEvent.press(button('Excluir'));
    expect(space.removeExpense).not.toHaveBeenCalled();

    await fireEvent.press(button('Confirmar exclusão'));
    expect(space.removeExpense).toHaveBeenCalledWith(expense.id);
    expect(onClose).toHaveBeenCalled();
  });
});
