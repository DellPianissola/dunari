import { screen } from '@testing-library/react-native';
import { renderScreen } from '../../../testing/render';
import { settle, unsettled } from '../../../testing/motion';
import { SCARF_ID, Traveler } from './Traveler';

afterEach(settle);

const scarves = () =>
  screen.getAllByTestId(SCARF_ID, { includeHiddenElements: true });

describe('Traveler', () => {
  it('waves the scarf over a body that stays put', async () => {
    unsettled();
    await renderScreen(<Traveler size={48} />);

    expect(scarves().length).toBeGreaterThan(1);
  });

  it('draws one scarf when the system asks for less motion', async () => {
    await renderScreen(<Traveler size={48} />);

    expect(scarves()).toHaveLength(1);
  });
});
