import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { animateInJs } from '../../testing/motion';
import { inScreen } from '../../testing/render';
import { Flow, LEAVING_ROW_ID } from './Flow';
import * as rowPlaces from './rowPlaces';
import { TextField } from './TextField';

const HIDDEN = { includeHiddenElements: true };
const ROW_HEIGHT = 40;
const NAMES = ['a', 'b', 'c', 'd', 'e'];

const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);
const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const leaving = () => screen.queryAllByTestId(LEAVING_ROW_ID, HIDDEN);
const styleOf = (id: string) =>
  StyleSheet.flatten(screen.getByTestId(id).parent?.props.style);
const shift = (id: string) =>
  (styleOf(id).transform as unknown as { translateY: number }[]).reduce(
    (sum, { translateY }) => sum + translateY,
    0,
  );
const list = (names: string[]) =>
  inScreen(
    <Flow>
      {names.map((name) => (
        <Text key={name}>{name}</Text>
      ))}
    </Flow>,
  );

beforeEach(() => {
  animateInJs();
  jest.useFakeTimers();
  reduceMotion.mockResolvedValue(false);
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  reduceMotion.mockResolvedValue(true);
});

describe('Flow', () => {
  it('fades up to four rows that leave and drops more than that at once', async () => {
    await render(list(['a']));
    await pass(1);
    await screen.rerender(list(NAMES));
    await pass(MOTION.duration.slow * 2);
    await screen.rerender(list(['a']));
    expect(leaving()).toHaveLength(4);
    await pass(MOTION.duration.slow * 2);

    await screen.rerender(list(NAMES));
    await pass(MOTION.duration.slow * 2);
    await screen.rerender(list([]));
    expect(leaving()).toHaveLength(0);
  });

  it('moves what is below when something inside a row grows', async () => {
    let top = 0;
    jest
      .spyOn(rowPlaces, 'placeOf')
      .mockImplementation(() => ({ top, height: ROW_HEIGHT }));
    const form = (names: string[]) =>
      inScreen(
        <Flow>
          <View>
            <Flow>
              {names.map((name) => (
                <Text key={name}>{name}</Text>
              ))}
            </Flow>
          </View>
          <View testID="below" />
        </Flow>,
      );
    await render(form(['a']));
    await pass(1);
    await screen.rerender(form(['a', 'b']));
    await pass(MOTION.duration.slow * 2);
    expect(shift('below')).toBe(0);

    top = ROW_HEIGHT;
    await screen.rerender(form(['a', 'b', 'c']));
    expect(shift('below')).toBeCloseTo(-ROW_HEIGHT, 0);
    await pass(MOTION.duration.slow * 2);
    expect(shift('below')).toBe(0);
  });

  it('moves the rows when one changes its shape under the same key', async () => {
    let top = 0;
    jest
      .spyOn(rowPlaces, 'placeOf')
      .mockImplementation(() => ({ top, height: ROW_HEIGHT }));
    const rows = (shape: string) =>
      inScreen(
        <Flow shape={shape}>
          <View testID="row" />
        </Flow>,
      );
    await render(rows('closed'));
    await pass(1);
    await screen.rerender(rows('warm'));
    await pass(MOTION.duration.slow * 2);

    top = ROW_HEIGHT;
    await screen.rerender(rows('open'));
    expect(shift('row')).toBeCloseTo(-ROW_HEIGHT, 0);
  });

  it('does not raise the keyboard for a field that is leaving', async () => {
    const form = (asked: boolean) =>
      inScreen(
        <Flow>{asked ? <TextField autoFocus label="Nome" /> : null}</Flow>,
      );
    await render(form(true));
    await pass(1);
    expect(screen.getByLabelText('Nome').props.autoFocus).toBe(true);

    await screen.rerender(form(false));
    expect(leaving()).toHaveLength(1);
    expect(screen.getByLabelText('Nome', HIDDEN).props.autoFocus).toBe(false);
  });
});
