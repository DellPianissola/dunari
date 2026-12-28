import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { settle, unsettled } from '../../testing/motion';
import { inScreen } from '../../testing/render';
import { eachFrame, useReducedMotion } from '../motion';
import { deckPageId, ScreenDeck } from './ScreenDeck';

const HIDDEN = { includeHiddenElements: true };
const NAMES = ['a', 'b', 'c'];

function Page({ name, month = '' }: { name: string; month?: string }) {
  const [taps, setTaps] = useState(0);
  const still = useReducedMotion();
  return (
    <Pressable onPress={() => setTaps(taps + 1)}>
      <Text>{`${name}${month} ${taps} ${still ? 'parada' : 'viva'}`}</Text>
    </Pressable>
  );
}

const deck = (active: string, month?: string) =>
  inScreen(
    <ScreenDeck
      active={active}
      pages={NAMES.map((name) => ({
        key: name,
        node: <Page name={name} month={month} />,
      }))}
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

beforeEach(() => void unsettled());
afterEach(settle);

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

  it('leaves the hidden pages alone while the one in front is still moving', async () => {
    const stop = eachFrame(() => true);
    await render(deck('a'));
    await pass(MOTION.duration.slow * 6);
    expect(page('b')).toBeNull();

    stop();
    await pass(MOTION.duration.slow * 6);
    expect(page('b')).not.toBeNull();

    const settle = eachFrame(() => true);
    await screen.rerender(deck('a', '/11'));
    expect(screen.getByText('a/11 0 viva')).toBeOnTheScreen();
    await pass(MOTION.duration.slow * 6);
    expect(screen.getByText('b 0 parada', HIDDEN)).toBeOnTheScreen();

    settle();
    await pass(MOTION.duration.slow * 3);
    expect(screen.getByText('b/11 0 parada', HIDDEN)).toBeOnTheScreen();
  });

  it('drops a hidden update that a newer one overtook after it started', async () => {
    await render(deck('a'));
    await pass(MOTION.duration.slow * 3);
    await pass(MOTION.duration.slow * 3);
    await pass(MOTION.duration.slow * 3);
    expect(page('c')).not.toBeNull();
    const held: (() => void)[] = [];
    const hold = jest
      .spyOn(React, 'startTransition')
      .mockImplementation((update) => void held.push(update));
    await screen.rerender(deck('a', '/10'));
    await pass(MOTION.duration.slow * 3);
    hold.mockRestore();
    expect(held).toHaveLength(1);

    await act(async () => {
      React.startTransition(held[0]);
      await screen.rerender(deck('a', '/11'));
    });
    expect(screen.getByText('a/11 0 viva')).toBeOnTheScreen();
    expect(screen.getByText('b 0 parada', HIDDEN)).toBeOnTheScreen();

    await pass(MOTION.duration.slow * 3);
    expect(screen.getByText('b/11 0 parada', HIDDEN)).toBeOnTheScreen();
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
