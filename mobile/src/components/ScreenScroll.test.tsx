import { screen, userEvent, within } from '@testing-library/react-native';
import { Text } from 'react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { inScreen, renderScreen } from '../../testing/render';
import { spaceValue } from '../../testing/space';
import { SPACING } from '../theme/theme';
import {
  SCREEN_SCROLL_ID,
  SCREEN_CONTROLS_ID,
  SCREEN_STICKY_ID,
  ScreenScroll,
} from './ScreenScroll';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const refreshing = () =>
  screen.getByTestId(SCREEN_SCROLL_ID).props.refreshControl.props.refreshing;

describe('ScreenScroll', () => {
  it('keeps the period and the filters on top while the rest scrolls', async () => {
    jest.mocked(useSpace).mockReturnValue(spaceValue({}));
    await renderScreen(
      <ScreenScroll order="" navigator={<Text>Dezembro</Text>}>
        <Text>conteúdo</Text>
      </ScreenScroll>,
    );
    const sticky = within(screen.getByTestId(SCREEN_STICKY_ID));
    expect(sticky.getByText('Dezembro')).toBeOnTheScreen();
    expect(sticky.getByLabelText('Filtros')).toBeOnTheScreen();
    expect(sticky.getByTestId(SCREEN_CONTROLS_ID)).toHaveStyle({
      flexDirection: 'row',
      gap: SPACING[2],
    });
    expect(sticky.queryByText('conteúdo')).toBeNull();
    expect(
      screen.getByTestId(SCREEN_SCROLL_ID).props.stickyHeaderIndices,
    ).toEqual([0]);
  });

  it('syncs when pulled and spins until the sync ends', async () => {
    const sync = jest.fn();
    const scroll = () => (
      <ScreenScroll order="" navigator={null}>
        <Text>conteúdo</Text>
      </ScreenScroll>
    );
    jest.mocked(useSpace).mockReturnValue(spaceValue({ sync }));
    const view = await renderScreen(scroll());
    expect(refreshing()).toBe(false);

    jest
      .mocked(useSpace)
      .mockReturnValue(spaceValue({ sync, status: 'syncing' }));
    await userEvent.setup().pullToRefresh(screen.getByTestId(SCREEN_SCROLL_ID));
    expect(sync).toHaveBeenCalledTimes(1);
    expect(refreshing()).toBe(true);

    jest.mocked(useSpace).mockReturnValue(spaceValue({ sync }));
    await view.rerender(inScreen(scroll()));
    expect(refreshing()).toBe(false);
  });
});
