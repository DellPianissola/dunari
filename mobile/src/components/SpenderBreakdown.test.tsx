import { screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { addMonths } from '@dunari/core/lib/month';
import { freezeToday, THIS_MONTH } from '../../testing/clock';
import { inScreen, renderScreen } from '../../testing/render';
import { expenseView, spaceValue } from '../../testing/space';
import { StackedBar } from './charts/StackedBar';
import { SpenderBreakdown } from './SpenderBreakdown';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));
jest.mock('./charts/StackedBar', () => ({ StackedBar: jest.fn(() => null) }));

freezeToday();

const parts = () =>
  jest
    .mocked(StackedBar)
    .mock.lastCall![0].segments.map(({ key, percent }) => [key, percent]);

it('keeps each person in their place in the bar, even in an empty month', async () => {
  const oneOff = { kind: 'ONE_OFF', day: null } as const;
  jest.mocked(useSpace).mockReturnValue(
    spaceValue({
      expenses: [
        expenseView({ ...oneOff, id: 'a', spentById: 'ana', totalCents: 100 }),
        expenseView({ ...oneOff, id: 'b', spentById: 'bia', totalCents: 300 }),
      ],
    }),
  );
  const view = await renderScreen(<SpenderBreakdown month={THIS_MONTH} />);
  const before = parts();
  expect(before.slice(0, 2)).toEqual([
    ['ana', 25],
    ['bia', 75],
  ]);

  const empty = addMonths(THIS_MONTH, 1);
  await view.rerender(inScreen(<SpenderBreakdown month={empty} />));
  expect(parts()).toEqual(before.map(([key]) => [key, 0]));
  expect(screen.getByText('Nenhum gasto neste mês.')).toBeOnTheScreen();
});
