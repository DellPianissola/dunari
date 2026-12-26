import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { inScreen } from '../../testing/render';
import { Fold, FOLD_CONTENT_ID, FOLD_ID } from './Fold';
import * as rowPlaces from './rowPlaces';
import { useFold } from './useFold';

const FULL = 200;
const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);

function Section() {
  const [open, setOpen] = useState(true);
  const { toggle, fold } = useFold(open, () => setOpen(!open));
  return (
    <>
      <Text onPress={toggle}>título</Text>
      <Fold {...fold}>
        <Text>conteúdo</Text>
      </Fold>
    </>
  );
}

const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const height = () =>
  StyleSheet.flatten(
    screen.getByTestId(FOLD_ID, { includeHiddenElements: true }).props.style,
  ).height;
const tap = () => fireEvent.press(screen.getByText('título'));
const start = async (reduced: boolean) => {
  reduceMotion.mockResolvedValue(reduced);
  await render(inScreen(<Section />));
  await pass(1);
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(rowPlaces, 'placeOf').mockReturnValue({ top: 0, height: FULL });
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  reduceMotion.mockResolvedValue(true);
});

describe('Fold', () => {
  it('closes and opens little by little, then follows its content again', async () => {
    await start(false);
    expect(height()).toBeUndefined();

    await tap();
    await pass(MOTION.duration.fast / 2);
    expect(height()).toBeGreaterThan(0);
    expect(height()).toBeLessThan(FULL);
    await pass(MOTION.duration.slow * 2);
    expect(height()).toBe(0);

    await tap();
    await pass(MOTION.duration.fast / 2);
    expect(height()).toBeGreaterThan(0);
    await pass(MOTION.duration.slow * 2);
    expect(height()).toBeUndefined();
  });

  it('keeps the full height of the content while the window is closed', async () => {
    const content = () =>
      screen.getByTestId(FOLD_CONTENT_ID, { includeHiddenElements: true });
    await start(false);
    expect(content()).not.toHaveStyle({ position: 'absolute' });
    await tap();
    await pass(MOTION.duration.slow * 2);
    expect(height()).toBe(0);
    expect(content()).toHaveStyle({ position: 'absolute', left: 0, right: 0 });
    await tap();
    await pass(MOTION.duration.slow * 2);
    expect(content()).not.toHaveStyle({ position: 'absolute' });
  });

  it('turns back from where it is when tapped midway', async () => {
    await start(false);
    await tap();
    await pass(MOTION.duration.fast / 2);
    const midway = Number(height());
    await tap();
    expect(Number(height())).toBeCloseTo(midway, 0);
    await pass(MOTION.duration.slow * 2);
    expect(height()).toBeUndefined();
  });

  it('closes at once when the system asks for less motion', async () => {
    await start(true);
    await tap();
    expect(height()).toBe(0);
  });
});
