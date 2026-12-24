import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { animateInJs } from '../../testing/motion';
import { inScreen } from '../../testing/render';
import { LEAVING_PAGE_ID, Turn } from './Turn';

const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);
const HIDDEN = { includeHiddenElements: true };

const page = (order: string) =>
  inScreen(
    <Turn whole order={order}>
      <Text>{`página ${order}`}</Text>
    </Turn>,
  );
const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const leaving = () => screen.queryByTestId(LEAVING_PAGE_ID, HIDDEN);
const drift = (page = leaving()) => {
  const { transform } = StyleSheet.flatten(page?.props.style);
  return (transform as unknown as { translateX: number }[])[0].translateX;
};

beforeEach(() => {
  animateInJs();
  jest.useFakeTimers();
  reduceMotion.mockResolvedValue(false);
});
afterEach(() => {
  jest.useRealTimers();
  reduceMotion.mockResolvedValue(true);
});

describe('Turn', () => {
  it.each([
    ['forward', '1', '2', -1],
    ['back', '2', '1', 1],
  ])('takes the old page out when going %s', async (_way, from, to, side) => {
    await render(page(from));
    await pass(1);
    await screen.rerender(page(to));
    await pass(MOTION.duration.fast);
    expect(leaving()).toHaveTextContent(`página ${from}`);
    expect(Math.sign(drift())).toBe(side);

    await pass(MOTION.duration.slow);
    expect(leaving()).toBeNull();
    expect(screen.getByText(`página ${to}`)).toBeOnTheScreen();
  });

  it('hides the old page from whoever listens to the screen', async () => {
    await render(page('1'));
    await pass(1);
    await screen.rerender(page('2'));
    expect(screen.queryByText('página 1')).toBeNull();
  });

  it('swaps at once when the system asks for less motion', async () => {
    reduceMotion.mockResolvedValue(true);
    await render(page('1'));
    await pass(1);
    await screen.rerender(page('2'));
    expect(leaving()).toBeNull();
  });

  it('goes on from where it was when turned again midway', async () => {
    await render(page('1'));
    await pass(1);
    await screen.rerender(page('2'));
    await pass(MOTION.duration.fast);
    const before = drift();
    await screen.rerender(page('3'));
    const pages = screen.getAllByTestId(LEAVING_PAGE_ID, HIDDEN);
    expect(pages).toHaveLength(2);
    expect(drift(pages[0])).toBeCloseTo(before, 0);

    await pass(MOTION.duration.slow * 2);
    expect(leaving()).toBeNull();
    expect(screen.getByText('página 3')).toBeOnTheScreen();
  });
});
