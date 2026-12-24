import { screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { addMonths } from '@dunari/core/lib/month';
import { freezeToday, THIS_MONTH } from '../../testing/clock';
import { inScreen, renderScreen } from '../../testing/render';
import { expenseView, spaceValue } from '../../testing/space';
import { CategoryBreakdown } from './CategoryBreakdown';
import { Donut } from './charts/Donut';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));
jest.mock('./charts/Donut', () => ({ Donut: jest.fn(() => null) }));

freezeToday();

const slices = () =>
  jest
    .mocked(Donut)
    .mock.lastCall![0].segments.map(({ key, weight }) => [key, weight]);

it('keeps every slice in its place from month to month, even an empty one', async () => {
  const oneOff = { kind: 'ONE_OFF', day: null } as const;
  const space = spaceValue({
    expenses: [
      expenseView({ ...oneOff, categoryId: 'market', totalCents: 100 }),
    ],
  });
  jest.mocked(useSpace).mockReturnValue(space);
  const view = await renderScreen(<CategoryBreakdown month={THIS_MONTH} />);
  const before = slices();
  expect(before).toHaveLength(space.categories.length);
  expect(before).toContainEqual(['market', 100]);

  const empty = addMonths(THIS_MONTH, 1);
  await view.rerender(inScreen(<CategoryBreakdown month={empty} />));
  expect(slices()).toEqual(before.map(([key]) => [key, 0]));
  expect(screen.getByText('Nenhum gasto neste mês.')).toBeOnTheScreen();
});
