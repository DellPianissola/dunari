import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { use } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { animateInJs, shiftOf } from '../../testing/motion';
import { inScreen } from '../../testing/render';
import { PageContext, ReflowContext } from './Flow';
import {
  Backdrop,
  BACKDROP_CAP_ID,
  BACKDROP_ID,
  Clip,
  CLIP_ID,
  Under,
  UNDER_ID,
  useResize,
} from './Resize';
import * as rowPlaces from './rowPlaces';

const SHORT = 200;
const TALL = 500;
const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);
const above = jest.fn();
function Inside() {
  const reflow = use(ReflowContext);
  return <Text onPress={reflow}>dentro</Text>;
}

function Box({ lines }: { lines: number }) {
  const { box, reflow, settle, resizing } = useResize();
  return (
    <View ref={box} testID="box" onLayout={settle}>
      <Backdrop
        resizing={resizing}
        radius={12}
        backgroundColor="white"
        borderColor="black"
      />
      <ReflowContext value={reflow}>
        <Clip runs={resizing.runs}>
          <Text>{lines}</Text>
          <Inside />
        </Clip>
      </ReflowContext>
      <Under resizing={resizing} stretch>
        <Text>embaixo</Text>
      </Under>
    </View>
  );
}

const box = (lines: number, page = '') =>
  inScreen(
    <ReflowContext value={above}>
      <PageContext value={page}>
        <Box lines={lines} />
      </PageContext>
    </ReflowContext>,
  );
const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const shift = (id: string) => shiftOf(screen.getByTestId(id).props.style);
const sized = (height: number) =>
  jest.spyOn(rowPlaces, 'placeOf').mockReturnValue({ top: 0, height });
const from = async (height: number, reduced = false) => {
  reduceMotion.mockResolvedValue(reduced);
  const placeOf = sized(height);
  await render(box(1));
  await pass(1);
  return placeOf;
};

beforeEach(() => {
  jest.useFakeTimers();
  animateInJs();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  above.mockClear();
  reduceMotion.mockResolvedValue(true);
});

describe('useResize', () => {
  it('keeps the old edge when the box shrinks and brings it up', async () => {
    const placeOf = await from(TALL);
    expect(screen.queryByTestId(BACKDROP_CAP_ID)).toBeNull();

    placeOf.mockReturnValue({ top: 0, height: SHORT });
    await screen.rerender(box(2));
    expect(shift(BACKDROP_CAP_ID)).toBeCloseTo(TALL - SHORT, 0);
    expect(shift(UNDER_ID)).toBeCloseTo(TALL - SHORT, 0);
    expect(shift(BACKDROP_ID)).toBeCloseTo(0, 0);
    expect(screen.getByTestId(CLIP_ID)).not.toHaveStyle({ overflow: 'hidden' });

    await pass(MOTION.duration.slow * 2);
    expect(screen.queryByTestId(BACKDROP_CAP_ID)).toBeNull();
    expect(shift(UNDER_ID)).toBe(0);
  });

  it('hides what is past the old edge when the box grows and uncovers it', async () => {
    const placeOf = await from(SHORT);

    placeOf.mockReturnValue({ top: 0, height: TALL });
    await screen.rerender(box(2));
    expect(shift(BACKDROP_CAP_ID)).toBeCloseTo(SHORT - TALL, 0);
    expect(shift(UNDER_ID)).toBeCloseTo(SHORT - TALL, 0);
    expect(shift(CLIP_ID)).toBeCloseTo(SHORT - TALL, 0);
    expect(screen.getByTestId(CLIP_ID)).toHaveStyle({ overflow: 'hidden' });
    expect(screen.getByTestId(UNDER_ID)).toHaveStyle({
      marginBottom: SHORT - TALL,
    });

    await pass(MOTION.duration.slow * 2);
    expect(shift(CLIP_ID)).toBe(0);
    expect(screen.getByTestId(CLIP_ID)).not.toHaveStyle({ overflow: 'hidden' });
  });

  it('measures again when something inside it says it changed', async () => {
    const placeOf = await from(SHORT);

    placeOf.mockReturnValue({ top: 0, height: TALL });
    await fireEvent.press(screen.getByText('dentro'));
    expect(shift(BACKDROP_CAP_ID)).toBeCloseTo(SHORT - TALL, 0);
  });

  it('takes without moving a height that changed with no render', async () => {
    const placeOf = await from(SHORT);

    placeOf.mockReturnValue({ top: 0, height: TALL });
    await fireEvent(screen.getByTestId('box'), 'layout');
    await screen.rerender(box(2));
    expect(screen.queryByTestId(BACKDROP_CAP_ID)).toBeNull();
    expect(shift(UNDER_ID)).toBe(0);
  });

  it('takes the new height at once when the page under it changed', async () => {
    const placeOf = await from(SHORT);
    placeOf.mockReturnValue({ top: 0, height: TALL });
    await screen.rerender(box(2, '2026-11'));
    expect(shift(UNDER_ID)).toBe(0);
    expect(above).not.toHaveBeenCalled();

    placeOf.mockReturnValue({ top: 0, height: SHORT });
    await screen.rerender(box(3, '2026-11'));
    expect(shift(UNDER_ID)).toBeCloseTo(TALL - SHORT, 0);
  });

  it('tells the list above only when its height changed', async () => {
    const placeOf = await from(SHORT);
    await screen.rerender(box(2));
    expect(above).not.toHaveBeenCalled();

    placeOf.mockReturnValue({ top: 0, height: TALL });
    await screen.rerender(box(3));
    expect(above).toHaveBeenCalledTimes(1);
  });

  it('takes the new height at once when the system asks for less motion', async () => {
    const placeOf = await from(SHORT, true);
    placeOf.mockReturnValue({ top: 0, height: TALL });
    await screen.rerender(box(2));
    expect(screen.queryByTestId(BACKDROP_CAP_ID)).toBeNull();
    expect(shift(UNDER_ID)).toBe(0);
    expect(above).toHaveBeenCalledTimes(1);
  });
});
