import { fireEvent, screen } from '@testing-library/react-native';
import { LedgerFilterProvider } from '@dunari/core/sync/ledgerFilter';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import type { YearMonth } from '@dunari/core/lib/month';
import { freezeToday, THIS_MONTH } from '../../testing/clock';
import { inScreen, renderScreen } from '../../testing/render';
import { expenseView, spaceValue } from '../../testing/space';
import { ExpenseList } from './ExpenseList';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

freezeToday();

const list = (month: YearMonth) => (
  <LedgerFilterProvider>
    <ExpenseList month={month} onEdit={jest.fn()} />
  </LedgerFilterProvider>
);
const group = () => screen.getByRole('button', { name: 'Só deste mês' });

describe('ExpenseList', () => {
  it('shows the sum of the month beside the title, and nothing when it is empty', async () => {
    const once = { kind: 'ONE_OFF' as const, startMonth: THIS_MONTH };
    jest.mocked(useSpace).mockReturnValue(
      spaceValue({
        expenses: [
          expenseView({ ...once, id: 'a', name: 'Feira', totalCents: 1000 }),
          expenseView({ ...once, id: 'b', name: 'Pão', totalCents: 2550 }),
        ],
      }),
    );
    await renderScreen(list(THIS_MONTH));
    expect(screen.getByText('R$ 35,50')).toBeOnTheScreen();

    await screen.rerender(inScreen(list('2027-03')));
    expect(screen.queryByText(/^R\$/)).toBeNull();
  });

  it('keeps a group folded after a month that does not have it', async () => {
    jest.mocked(useSpace).mockReturnValue(
      spaceValue({
        expenses: [
          expenseView(),
          expenseView({
            id: 'market',
            name: 'Feira',
            kind: 'ONE_OFF',
            startMonth: THIS_MONTH,
            day: 3,
          }),
        ],
      }),
    );
    await renderScreen(list(THIS_MONTH));
    await fireEvent.press(group());
    expect(group()).toBeCollapsed();

    await screen.rerender(inScreen(list('2027-01')));
    expect(screen.queryByRole('button', { name: 'Só deste mês' })).toBeNull();
    await screen.rerender(inScreen(list(THIS_MONTH)));
    expect(group()).toBeCollapsed();
  });
});
