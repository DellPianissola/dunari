import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { MOTION } from '../../brand/theme';
import { Cents } from './components/Cents';
import { eachFrame, tweened } from './motion';

describe('tweened', () => {
  it('starts new figures from nothing and drops the ones that left', () => {
    const middle = tweened({ a: 10, gone: 5 }, { a: 20, b: 8 }, 0.3);
    expect(Object.keys(middle)).toEqual(['a', 'b']);
    expect(middle.a).toBeGreaterThan(10);
    expect(middle.a).toBeLessThan(20);
    expect(middle.b).toBeGreaterThan(0);
  });

  it('lands exactly on the target', () => {
    expect(tweened({ a: 1 }, { a: 7 }, 1.2)).toEqual({ a: 7 });
  });
});

describe('eachFrame', () => {
  const frames: FrameRequestCallback[] = [];
  const next = (now: number) => frames.shift()?.(now);
  const cancel = jest.fn();

  beforeEach(() => {
    frames.length = 0;
    cancel.mockClear();
    jest
      .spyOn(globalThis, 'requestAnimationFrame')
      .mockImplementation((frame) => frames.push(frame));
    jest.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(cancel);
  });
  afterEach(() => jest.restoreAllMocks());

  it('beats once a frame for everyone, until each one is done', () => {
    const short = jest.fn((now: number) => now < 1);
    const long = jest.fn((now: number) => now < 2);
    eachFrame(short);
    eachFrame(long);
    expect(frames).toHaveLength(1);

    next(1);
    next(2);
    expect(short).toHaveBeenCalledTimes(1);
    expect(long).toHaveBeenCalledTimes(2);
    expect(frames).toHaveLength(0);
  });

  it('stops beating only when the last one gives up', () => {
    const stopFirst = eachFrame(() => true);
    const stopLast = eachFrame(() => true);
    stopFirst();
    expect(cancel).not.toHaveBeenCalled();
    stopLast();
    expect(cancel).toHaveBeenCalledTimes(1);
  });
});

describe('Cents', () => {
  const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);
  const pass = (ms: number) =>
    act(async () => {
      await jest.advanceTimersByTimeAsync(ms);
    });

  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
    reduceMotion.mockResolvedValue(true);
  });

  it('counts from one amount to the other', async () => {
    reduceMotion.mockResolvedValue(false);
    await render(<Cents value={10000} testID="cents" />);
    await pass(MOTION.duration.count * 2);
    expect(screen.getByText('R$ 100,00')).toBeOnTheScreen();

    await screen.rerender(<Cents value={20000} testID="cents" />);
    await pass(MOTION.duration.fast);
    const midway = String(screen.getByTestId('cents').props.children);
    expect(midway).not.toBe('R$ 100,00');
    expect(midway).not.toBe('R$ 200,00');

    await pass(MOTION.duration.count * 2);
    expect(screen.getByText('R$ 200,00')).toBeOnTheScreen();
  });

  it('jumps to the amount when the system asks for less motion', async () => {
    await render(<Cents value={10000} />);
    await pass(1);
    await screen.rerender(<Cents value={20000} />);
    expect(screen.getByText('R$ 200,00')).toBeOnTheScreen();
  });
});
