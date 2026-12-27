import { screen } from '@testing-library/react-native';
import { monthEntries } from '@dunari/core/lib/ledger';
import { byPaymentMethod } from '@dunari/core/lib/paymentMethods';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { freezeToday, THIS_MONTH } from '../../testing/clock';
import { renderScreen } from '../../testing/render';
import { expenseView, METHODS, spaceValue } from '../../testing/space';
import { PaymentBreakdown } from './PaymentBreakdown';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));
jest.mock('./charts/StackedBar', () => ({ StackedBar: jest.fn(() => null) }));

freezeToday();

const oneOff = { kind: 'ONE_OFF', day: null } as const;

it('totals the month by what it was paid with, naming whose card it is', async () => {
  const expenses = [
    expenseView({
      ...oneOff,
      id: 'a',
      totalCents: 30000,
      paidWithId: 'card',
    }),
    expenseView({
      ...oneOff,
      id: 'b',
      totalCents: 10000,
      paidWithId: 'pix',
    }),
    expenseView({ ...oneOff, id: 'c', totalCents: 50000 }),
  ];
  jest
    .mocked(useSpace)
    .mockReturnValue(spaceValue({ paymentMethods: METHODS, expenses }));
  await renderScreen(
    <PaymentBreakdown
      month={THIS_MONTH}
      paid={byPaymentMethod(monthEntries(expenses, THIS_MONTH), METHODS)}
    />,
  );

  expect(screen.getByText('Por conta e cartão')).toBeOnTheScreen();
  expect(screen.getByText('Nubank · Bia')).toBeOnTheScreen();
  expect(screen.getByText('75%')).toBeOnTheScreen();
  expect(screen.getByText('Pix')).toBeOnTheScreen();
  expect(screen.getByText('25%')).toBeOnTheScreen();
});
