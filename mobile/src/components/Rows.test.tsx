import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { inScreen } from '../../testing/render';
import { Cents } from './Cents';
import { Grow, GROW_CONTENT_ID, GROW_ID } from './Grow';
import { LEAVING_ROWS_ID, Rows } from './Rows';

const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);
const HIDDEN = { includeHiddenElements: true };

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
const leaving = () => screen.queryByTestId(LEAVING_ROWS_ID, HIDDEN);
const opacity = () =>
  Number(StyleSheet.flatten(leaving()?.props.style).opacity);

beforeEach(() => {
  jest.useFakeTimers();
  reduceMotion.mockResolvedValue(false);
});
afterEach(() => {
  jest.useRealTimers();
  reduceMotion.mockResolvedValue(true);
});

describe('Rows', () => {
  it('keeps the old rows fading for as long as the card takes to shrink', async () => {
    await render(list(['luz', 'água']));
    await pass(1);
    await screen.rerender(list([], '2026-02'));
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
    await screen.rerender(list(['luz', 'água'], '2026-02'));
    expect(leaving()).toBeNull();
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
    await screen.rerender(list([], '2026-02'));
    expect(leaving()).toBeNull();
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

    await render(card(['luz', 'água']));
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
