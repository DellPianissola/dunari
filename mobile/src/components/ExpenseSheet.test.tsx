import { fireEvent, screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { freezeToday } from '../../testing/clock';
import { renderScreen } from '../../testing/render';
import { choose, field } from '../../testing/select';
import { expenseView, METHODS, spaceValue } from '../../testing/space';
import { ExpenseSheet } from './ExpenseSheet';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const MONTH = '2026-12';

freezeToday();

const space = spaceValue();
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useSpace).mockReturnValue(space);
});

describe('ExpenseSheet', () => {
  it('offers today while the month open is the one running', async () => {
    await renderScreen(
      <ExpenseSheet
        visible
        expense={expenseView({ kind: 'ONE_OFF', day: null })}
        month={MONTH}
        onClose={jest.fn()}
      />,
    );

    await choose('Dia', 'Hoje');

    expect(field('Dia')).toHaveAccessibleName('Dia: 20');
  });

  it('does not offer today in another month', async () => {
    await renderScreen(
      <ExpenseSheet
        visible
        expense={expenseView({ kind: 'ONE_OFF', day: null })}
        month="2026-11"
        onClose={jest.fn()}
      />,
    );

    await fireEvent.press(field('Dia'));

    expect(screen.queryByRole('radio', { name: 'Hoje' })).toBeNull();
  });

  it('asks what it was paid with, and moves a purchase made after the card closed', async () => {
    const methods = spaceValue({ paymentMethods: METHODS });
    jest.mocked(useSpace).mockReturnValue(methods);
    const expense = expenseView({ kind: 'ONE_OFF', day: 25 });
    await renderScreen(
      <ExpenseSheet
        visible
        expense={expense}
        month={MONTH}
        onClose={jest.fn()}
      />,
    );
    expect(field('Dia')).toHaveAccessibleName('Dia: 25');
    expect(field('Pago com')).toHaveAccessibleName('Pago com: Não informar');

    await fireEvent.press(field('Pago com'));
    expect(screen.queryByRole('radio', { name: 'Cheque' })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Nubank' }));
    expect(field('Dia da compra')).toHaveAccessibleName('Dia da compra: 25');
    expect(screen.getByText('Entra em janeiro de 2027')).toBeOnTheScreen();
    await fireEvent.press(button('Salvar'));

    expect(methods.saveExpense).toHaveBeenCalledWith(
      expense,
      expect.objectContaining({ paidWithId: 'card', startMonth: '2027-01' }),
      MONTH,
    );
  });

  it('offers the days the month has, and every day once the expense repeats', async () => {
    const expense = expenseView({ kind: 'ONE_OFF', day: null });
    await renderScreen(
      <ExpenseSheet
        visible
        expense={expense}
        month="2026-02"
        onClose={jest.fn()}
      />,
    );
    expect(field('Dia')).toHaveAccessibleName('Dia: Sem dia');
    await fireEvent.press(field('Dia'));
    expect(screen.queryByRole('radio', { name: '29' })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: '28' }));

    await choose('Dia', 'Sem dia');
    expect(field('Dia')).toHaveAccessibleName('Dia: Sem dia');
    await choose('Dia', '12');
    await choose('Dia', '12');
    expect(field('Dia')).toHaveAccessibleName('Dia: Sem dia');
    await choose('Pagamento', 'Todo mês');
    await choose('Dia', '31');
    await fireEvent.press(button('Salvar'));
    expect(space.saveExpense).toHaveBeenCalledWith(
      expense,
      expect.objectContaining({ day: 31, kind: 'RECURRING' }),
      '2026-02',
    );
  });

  it('creates what it was paid with and comes back to the expense with it picked', async () => {
    jest.mocked(space.savePaymentMethod).mockReturnValue('inter');
    const expense = expenseView({ name: 'Mercado' });
    await renderScreen(
      <ExpenseSheet
        visible
        expense={expense}
        month={MONTH}
        onClose={jest.fn()}
      />,
    );
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Feira');
    await choose('Pago com', 'Adicionar');
    expect(screen.getByText('Nova conta ou cartão')).toBeOnTheScreen();
    expect(button('Voltar')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Inter');
    await fireEvent.press(button('Salvar'));
    expect(space.savePaymentMethod).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ name: 'Inter' }),
    );
    expect(screen.getByLabelText('Nome')).toHaveProp('value', 'Feira');

    await fireEvent.press(button('Salvar'));
    expect(space.saveExpense).toHaveBeenCalledWith(
      expense,
      expect.objectContaining({ name: 'Feira', paidWithId: 'inter' }),
      MONTH,
    );
  });

  it('creates a category from the expense, and going back keeps what was typed', async () => {
    jest.mocked(space.saveCategory).mockReturnValue('pet');
    await renderScreen(
      <ExpenseSheet
        visible
        expense={expenseView()}
        month={MONTH}
        onClose={jest.fn()}
      />,
    );
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Ração');
    await choose('Categoria', 'Adicionar categoria');
    expect(screen.getByText('Nova categoria')).toBeOnTheScreen();
    await fireEvent.press(button('Voltar'));
    expect(screen.getByLabelText('Nome')).toHaveProp('value', 'Ração');
    expect(space.saveCategory).not.toHaveBeenCalled();
  });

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
