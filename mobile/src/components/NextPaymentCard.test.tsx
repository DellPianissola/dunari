import { fireEvent, screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { freezeToday, THIS_MONTH } from '../../testing/clock';
import { renderScreen } from '../../testing/render';
import { expenseView, METHODS, spaceValue } from '../../testing/space';
import { NextPaymentCard } from './NextPaymentCard';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

freezeToday();

describe('NextPaymentCard', () => {
  it('shows the closest bill still to be paid and opens it', async () => {
    const paid = expenseView({ id: 'paid', name: 'Luz', day: 10 });
    const next = expenseView({ startMonth: THIS_MONTH, day: 25 });
    jest
      .mocked(useSpace)
      .mockReturnValue(spaceValue({ expenses: [paid, next] }));
    const onEdit = jest.fn();
    await renderScreen(<NextPaymentCard onEdit={onEdit} />);

    await fireEvent.press(
      screen.getByLabelText('Aluguel, Vence em 5 dias (25/12), R$ 2.170,00'),
    );
    expect(onEdit).toHaveBeenCalledWith(next);
  });

  it('leaves out what was bought on a card that closes a statement', async () => {
    jest.mocked(useSpace).mockReturnValue(
      spaceValue({
        paymentMethods: METHODS,
        expenses: [
          expenseView({ id: 'a', name: 'Tênis', day: 22, paidWithId: 'card' }),
          expenseView({ id: 'b', name: 'Luz', day: 25, paidWithId: 'pix' }),
        ],
      }),
    );
    await renderScreen(<NextPaymentCard onEdit={jest.fn()} />);

    expect(screen.getByText('Luz')).toBeOnTheScreen();
    expect(screen.queryByText('Tênis')).toBeNull();
  });

  it('says so when no expense has a due day', async () => {
    jest
      .mocked(useSpace)
      .mockReturnValue(spaceValue({ expenses: [expenseView({ day: null })] }));
    await renderScreen(<NextPaymentCard onEdit={jest.fn()} />);

    expect(
      screen.getByText('Nenhuma conta com dia de vencimento.'),
    ).toBeOnTheScreen();
  });
});
