import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo, Text } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { animateInJs, shiftOf } from '../../testing/motion';
import { inScreen } from '../../testing/render';
import { ReflowContext } from './Flow';
import { Fold, FOLD_CONTENT_ID, FOLD_ID, FOLD_WINDOW_ID } from './Fold';
import * as rowPlaces from './rowPlaces';

const FULL = 200;
const HIDDEN = { includeHiddenElements: true };
const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);
const above = jest.fn();

function Section() {
  const [open, setOpen] = useState(true);
  return (
    <ReflowContext value={above}>
      <Text onPress={() => setOpen(!open)}>título</Text>
      <Fold open={open}>
        <Text>conteúdo</Text>
      </Fold>
    </ReflowContext>
  );
}

const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const fold = () => screen.getByTestId(FOLD_ID, HIDDEN);
const pane = () => screen.getByTestId(FOLD_WINDOW_ID, HIDDEN);
const content = () => screen.getByTestId(FOLD_CONTENT_ID, HIDDEN);
const shift = (node: { props: Record<string, unknown> }) =>
  shiftOf(node.props.style);
const tap = () => fireEvent.press(screen.getByText('título'));
const start = async (reduced: boolean) => {
  reduceMotion.mockResolvedValue(reduced);
  await render(inScreen(<Section />));
  await pass(1);
};

beforeEach(() => {
  jest.useFakeTimers();
  animateInJs();
  jest.spyOn(rowPlaces, 'placeOf').mockReturnValue({ top: 0, height: FULL });
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  above.mockClear();
  reduceMotion.mockResolvedValue(true);
});

describe('Fold', () => {
  it('shuts the layout at once and slides a window over the content', async () => {
    await start(false);
    expect(fold()).not.toHaveStyle({ height: 0 });
    expect(pane()).not.toHaveStyle({ overflow: 'hidden' });

    await tap();
    expect(fold()).toHaveStyle({ height: 0 });
    expect(pane()).toHaveStyle({ position: 'absolute', overflow: 'hidden' });
    expect(shift(pane())).toBeCloseTo(0, 0);

    await pass(MOTION.duration.slow / 2);
    expect(shift(pane())).toBeLessThan(0);
    expect(shift(pane())).toBeGreaterThan(-FULL);
    expect(shift(content())).toBeCloseTo(-shift(pane()), 0);

    await pass(MOTION.duration.slow * 2);
    expect(pane()).toHaveStyle({ opacity: 0 });
  });

  it('opens the layout at once and uncovers the content little by little', async () => {
    await start(false);
    await tap();
    await pass(MOTION.duration.slow * 2);

    await tap();
    expect(fold()).not.toHaveStyle({ height: 0 });
    expect(pane()).not.toHaveStyle({ position: 'absolute' });
    expect(shift(pane())).toBeCloseTo(-FULL, 0);
    expect(shift(content())).toBeCloseTo(FULL, 0);

    await pass(MOTION.duration.slow * 2);
    expect(shift(pane())).toBe(0);
    expect(pane()).not.toHaveStyle({ overflow: 'hidden' });
  });

  it('turns back from where it is when tapped midway', async () => {
    await start(false);
    await tap();
    await pass(MOTION.duration.slow / 2);
    const edge = FULL + shift(pane());

    await tap();
    expect(FULL + shift(pane())).toBeCloseTo(edge, 0);
    await pass(MOTION.duration.slow * 2);
    expect(shift(pane())).toBe(0);
  });

  it('tells the list above, so what comes after it moves along', async () => {
    await start(false);
    expect(above).not.toHaveBeenCalled();
    await tap();
    expect(above).toHaveBeenCalledTimes(1);
  });

  it('closes at once when the system asks for less motion', async () => {
    await start(true);
    await tap();
    expect(fold()).toHaveStyle({ height: 0 });
    expect(pane()).toHaveStyle({ opacity: 0 });
    expect(shift(pane())).toBe(0);
  });
});
