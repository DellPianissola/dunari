import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { animateInJs } from '../../testing/motion';
import { inScreen } from '../../testing/render';
import { useReducedMotion } from '../motion';
import { deckPageId, ScreenDeck } from './ScreenDeck';

const HIDDEN = { includeHiddenElements: true };
const NAMES = ['a', 'b', 'c'];

function Page({ name }: { name: string }) {
  const [taps, setTaps] = useState(0);
  const still = useReducedMotion();
  return (
    <Pressable onPress={() => setTaps(taps + 1)}>
      <Text>{`${name} ${taps} ${still ? 'parada' : 'viva'}`}</Text>
    </Pressable>
  );
}

const deck = (active: string) =>
  inScreen(
    <ScreenDeck
      active={active}
      pages={NAMES.map((name) => ({ key: name, node: <Page name={name} /> }))}
    />,
  );
const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const page = (name: string) => screen.queryByTestId(deckPageId(name), HIDDEN);
const drift = (name: string) => {
  const { transform } = StyleSheet.flatten(page(name)?.props.style);
  return (transform as unknown as { translateX: number }[])[0].translateX;
};

beforeEach(() => {
  animateInJs();
  jest.useFakeTimers();
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(false);
});
afterEach(() => {
  jest.useRealTimers();
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true);
});

describe('ScreenDeck', () => {
  it('opens with one page and mounts the others while idle', async () => {
    await render(deck('a'));
    expect(page('b')).toBeNull();

    await pass(MOTION.duration.slow * 3);
    expect(page('b')).not.toBeNull();
    await pass(MOTION.duration.slow * 3);
    expect(page('c')).not.toBeNull();
    expect(screen.queryByText(/^b/)).toBeNull();
  });

  it('keeps a page as it was left', async () => {
    await render(deck('a'));
    await pass(1);
    await fireEvent.press(screen.getByText('a 0 viva'));
    await screen.rerender(deck('b'));
    await pass(MOTION.duration.slow * 2);
    expect(screen.getByText('b 0 viva')).toBeOnTheScreen();
    expect(screen.getByText('a 1 parada', HIDDEN)).toBeOnTheScreen();

    await screen.rerender(deck('a'));
    await pass(MOTION.duration.slow * 2);
    expect(screen.getByText('a 1 viva')).toBeOnTheScreen();
  });

  it('slides the pages to the side of the tab, even turned midway', async () => {
    await render(deck('b'));
    await pass(1);
    await screen.rerender(deck('c'));
    await pass(MOTION.duration.fast);
    expect(drift('b')).toBeLessThan(0);
    expect(drift('c')).toBeGreaterThan(0);

    const before = drift('c');
    await screen.rerender(deck('a'));
    expect(drift('c')).toBeCloseTo(before, 0);
    expect(drift('a')).toBeLessThan(0);

    await pass(MOTION.duration.slow * 2);
    expect(drift('a')).toBeCloseTo(0);
    expect(drift('b')).not.toBeCloseTo(0);
    expect(drift('c')).toBeGreaterThan(0);
  });
});
