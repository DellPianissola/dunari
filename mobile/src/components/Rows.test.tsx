import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { animateInJs } from '../../testing/motion';
import { inScreen } from '../../testing/render';
import { Cents } from './Cents';
import { Grow, GROW_CONTENT_ID, GROW_ID } from './Grow';
import type { RowPlace } from './rowPlaces';
import * as rowPlaces from './rowPlaces';
import { LEAVING_ROW_ID, Rows } from './Rows';
import { LEAVING_PAGE_ID } from './Turn';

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
const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const leaving = () => screen.queryByTestId(LEAVING_ROW_ID, HIDDEN);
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
    const shift = () => {
      const row = StyleSheet.flatten(
        screen.getByText('água').parent?.props.style,
      );
      return (row.transform as unknown as { translateY: number }[]).reduce(
        (sum, { translateY }) => sum + translateY,
        0,
      );
    };

    tops = [at(0), at(1)];
    await render(list(['luz', 'água']));
    await pass(1);
    tops = [at(0)];
    await screen.rerender(list(['água']));
    expect(shift()).toBeCloseTo(ROW_HEIGHT, 0);
    expect(leaving()).toHaveStyle({ top: 0, height: ROW_HEIGHT });

    await pass(MOTION.duration.slow * 2);
    expect(shift()).toBe(0);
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

  it('turns the whole list when the month changes', async () => {
    await render(list(['luz']));
    await pass(1);
    await screen.rerender(list(['água'], '2026-02'));
    expect(leaving()).toBeNull();
    expect(screen.getByTestId(LEAVING_PAGE_ID, HIDDEN)).toHaveTextContent(
      'luz',
    );

    await pass(MOTION.duration.slow * 2);
    expect(screen.queryByText('luz', HIDDEN)).toBeNull();
  });

  it('shows the amounts of the old rows already counted', async () => {
    const amounts = (values: number[]) =>
      inScreen(
        <Rows>
          {values.map((value) => (
            <Cents key={value} value={value} />
          ))}
        </Rows>,
      );
    await render(amounts([10000]));
    await pass(MOTION.duration.count * 2);
    await screen.rerender(amounts([]));
    expect(screen.getByText('R$ 100,00', HIDDEN)).toBeOnTheScreen();
  });

  it('drops the old rows at once when the system asks for less motion', async () => {
    reduceMotion.mockResolvedValue(true);
    await render(list(['luz']));
    await pass(1);
    await screen.rerender(list([]));
    expect(leaving()).toBeNull();
    await screen.rerender(list(['água'], '2026-02'));
    expect(screen.queryByTestId(LEAVING_PAGE_ID, HIDDEN)).toBeNull();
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
