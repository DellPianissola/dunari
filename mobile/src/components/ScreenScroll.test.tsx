import {
  fireEvent,
  screen,
  userEvent,
  within,
} from '@testing-library/react-native';
import { use } from 'react';
import { Text } from 'react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { settle, shiftOf, unsettled } from '../../testing/motion';
import { inScreen, renderScreen } from '../../testing/render';
import { spaceValue } from '../../testing/space';
import { MOTION } from '../../../brand/theme';
import { SPACING } from '../theme/theme';
import { ReflowContext } from './Flow';
import * as rowPlaces from './rowPlaces';
import {
  SCREEN_SCROLL_ID,
  SCREEN_CONTROLS_ID,
  SCREEN_FLOW_ID,
  SCREEN_STICKY_ID,
  ScreenScroll,
} from './ScreenScroll';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const ROOM = 600;
const TALL = 2000;
const FOLDED = 300;

function Folding() {
  const reflow = use(ReflowContext);
  return <Text onPress={reflow}>recolher</Text>;
}
const scrolledTo = (y: number) =>
  fireEvent.scroll(screen.getByTestId(SCREEN_SCROLL_ID), {
    nativeEvent: {
      contentOffset: { y },
      contentSize: { height: TALL },
      layoutMeasurement: { height: ROOM },
    },
  });
const drift = () => shiftOf(screen.getByTestId(SCREEN_FLOW_ID).props.style);

afterEach(settle);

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

  describe('when what is on it gets shorter', () => {
    const fold = async (y: number) => {
      const { pass } = unsettled();
      jest.mocked(useSpace).mockReturnValue(spaceValue({}));
      const placeOf = jest
        .spyOn(rowPlaces, 'placeOf')
        .mockReturnValue({ top: 0, height: TALL });
      await renderScreen(
        <ScreenScroll order="" navigator={null}>
          <Folding />
        </ScreenScroll>,
      );
      await pass(1);
      await scrolledTo(y);
      placeOf.mockReturnValue({ top: 0, height: TALL - FOLDED });
      await fireEvent.press(screen.getByText('recolher'));
      return pass;
    };

    it('eases down what the end of the scroll pulled, instead of jumping', async () => {
      const pass = await fold(TALL - ROOM);
      expect(drift()).toBeCloseTo(-FOLDED, 0);

      await pass(MOTION.duration.slow * 2);
      expect(drift()).toBe(0);
    });

    it('eases only the part that did not fit under what was left to scroll', async () => {
      await fold(TALL - ROOM - 100);
      expect(drift()).toBeCloseTo(100 - FOLDED, 0);
    });

    it('leaves it alone away from the end', async () => {
      await fold(0);
      expect(drift()).toBe(0);
    });
  });
});
