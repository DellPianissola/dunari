import { screen, userEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { inScreen, renderScreen } from '../../testing/render';
import { spaceValue } from '../../testing/space';
import { SCREEN_SCROLL_ID, ScreenScroll } from './ScreenScroll';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const refreshing = () =>
  screen.getByTestId(SCREEN_SCROLL_ID).props.refreshControl.props.refreshing;

describe('ScreenScroll', () => {
  it('syncs when pulled and spins until the sync ends', async () => {
    const sync = jest.fn();
    const scroll = () => (
      <ScreenScroll title="Visão mensal" navigator={null}>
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
