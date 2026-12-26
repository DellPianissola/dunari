import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { animateInJs } from '../../testing/motion';
import { inScreen } from '../../testing/render';
import { LEAVING_ROW_ID } from './Flow';
import { Grow, GROW_CONTENT_ID, GROW_ID } from './Grow';
import type { RowPlace } from './rowPlaces';
import * as rowPlaces from './rowPlaces';
import { Rows } from './Rows';
import { SLIDE_ID } from './Slide';

const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);
const HIDDEN = { includeHiddenElements: true };

const ROW_HEIGHT = 40;

const list = (names: string[], order = '2026-01') =>
  inScreen(
    <Rows order={order} empty={<Text>vazio</Text>}>
      {names.map((name) => (
        <Text key={name}>{name}</Text>
      ))}
    </Rows>,
  );
const laid = (name: string) =>
  fireEvent(screen.getByText(name), 'layout', {
    nativeEvent: { layout: { y: 0, height: ROW_HEIGHT } },
  });
const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const leaving = () => screen.queryByTestId(LEAVING_ROW_ID, HIDDEN);
const slid = () => {
  const { opacity, transform } = StyleSheet.flatten(
    screen.getByTestId(SLIDE_ID).props.style,
  );
  const [{ translateX }] = transform as unknown as { translateX: number }[];
  return { opacity: Number(opacity), shift: translateX };
};
const shift = (name: string) => {
  const row = StyleSheet.flatten(screen.getByText(name).parent?.props.style);
  return (row.transform as unknown as { translateY: number }[]).reduce(
    (sum, { translateY }) => sum + translateY,
    0,
  );
};
const opacity = () =>
  Number(StyleSheet.flatten(leaving()?.props.style).opacity);

beforeEach(() => {
  animateInJs();
  jest.useFakeTimers();
  reduceMotion.mockResolvedValue(false);
});
afterEach(() => {
  jest.useRealTimers();
  reduceMotion.mockResolvedValue(true);
});

describe('Rows', () => {
  it('keeps the old row fading for as long as the card takes to shrink', async () => {
    await render(list(['luz']));
    await pass(1);
    await laid('luz');
    await screen.rerender(list([]));
    expect(screen.getByText('vazio')).toBeOnTheScreen();
    expect(screen.getByText('luz', HIDDEN)).toBeOnTheScreen();
    expect(screen.queryByText('luz')).toBeNull();

    await pass(MOTION.duration.slow / 2);
    expect(opacity()).toBeGreaterThan(0.2);
    expect(opacity()).toBeLessThan(0.8);

    await pass(MOTION.duration.slow);
    expect(leaving()).toBeNull();
  });

  it('leaves nothing behind when it grows', async () => {
    await render(list(['luz']));
    await pass(1);
    await screen.rerender(list(['luz', 'água']));
    expect(leaving()).toBeNull();
  });

  it('slides the rows below into the place of the one that left', async () => {
    let tops: RowPlace[] = [];
    const placeOf = jest
      .spyOn(rowPlaces, 'placeOf')
      .mockImplementation(() => tops.shift() ?? { top: 0, height: 0 });
    const at = (index: number) => ({
      top: index * ROW_HEIGHT,
      height: ROW_HEIGHT,
    });

    tops = [at(0), at(1)];
    await render(list(['luz', 'água']));
    await pass(1);
    tops = [at(0)];
    await screen.rerender(list(['água']));
    expect(shift('água')).toBeCloseTo(ROW_HEIGHT, 0);
    expect(leaving()).toHaveStyle({ top: 0, height: ROW_HEIGHT });

    await pass(MOTION.duration.slow * 2);
    expect(shift('água')).toBe(0);
    placeOf.mockRestore();
  });

  it('lets a row finish leaving when another goes right after', async () => {
    await render(list(['luz', 'água', 'gás']));
    await pass(1);
    await screen.rerender(list(['água', 'gás']));
    await pass(MOTION.duration.slow / 2);
    await screen.rerender(list(['gás']));
    const ghosts = screen.getAllByTestId(LEAVING_ROW_ID, HIDDEN);
    expect(ghosts).toHaveLength(2);
    expect(
      Number(StyleSheet.flatten(ghosts[0].props.style).opacity),
    ).toBeLessThan(0.9);

    await pass(MOTION.duration.slow * 2);
    expect(leaving()).toBeNull();
  });

  it('slides the new list in when the month changes, with no old copy', async () => {
    await render(list(['luz']));
    await pass(1);
    await screen.rerender(list(['água'], '2026-02'));
    expect(leaving()).toBeNull();
    expect(screen.queryByText('luz', HIDDEN)).toBeNull();
    expect(slid().opacity).toBeLessThan(1);
    expect(slid().shift).toBeGreaterThan(0);

    await pass(MOTION.duration.slow * 2);
    expect(slid()).toEqual({ opacity: 1, shift: 0 });
  });

  it('measures no row when the whole list turns', async () => {
    await render(list(['luz', 'água']));
    await pass(1);
    const placeOf = jest.spyOn(rowPlaces, 'placeOf');
    await screen.rerender(list(['gás', 'mel'], '2026-02'));
    expect(placeOf).not.toHaveBeenCalled();
    placeOf.mockRestore();
  });

  it('drops the old rows at once when the system asks for less motion', async () => {
    reduceMotion.mockResolvedValue(true);
    await render(list(['luz']));
    await pass(1);
    await screen.rerender(list([]));
    expect(leaving()).toBeNull();
    await screen.rerender(list(['água'], '2026-02'));
    expect(slid()).toEqual({ opacity: 1, shift: 0 });
  });

  it('closes over the old rows, never over an empty gap', async () => {
    const card = (names: string[]) =>
      inScreen(
        <Grow>
          <Rows>
            {names.map((name) => (
              <Text key={name}>{name}</Text>
            ))}
          </Rows>
        </Grow>,
      );
    const measured = (height: number) =>
      fireEvent(screen.getByTestId(GROW_CONTENT_ID), 'layout', {
        nativeEvent: { layout: { height } },
      });
    const height = () =>
      Number(
        StyleSheet.flatten(screen.getByTestId(GROW_ID).props.style).height,
      );

    await render(card(['luz']));
    await pass(1);
    await laid('luz');
    await measured(100);
    await screen.rerender(card([]));
    await measured(0);
    const frames = MOTION.duration.slow / 16 - 2;
    for (let frame = 0; frame < frames; frame += 1) {
      await pass(16);
      expect(Math.abs(opacity() - height() / 100)).toBeLessThan(0.15);
    }
  });
});
