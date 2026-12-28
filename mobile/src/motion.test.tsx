import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, Text } from 'react-native';
import { MOTION } from '../../brand/theme';
import { animateInJs } from '../testing/motion';
import {
  EASE_IN_OUT,
  eachFrame,
  Offstage,
  useFollow,
  useGlide,
  useRuns,
} from './motion';

const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);
const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

function Glider({ to, onEnd }: { to: number; onEnd?: () => void }) {
  useGlide(to, { onEnd });
  return <Text>{to}</Text>;
}

describe('useGlide', () => {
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

  it('starts nothing while it is already in place', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    await render(<Glider to={1} />);
    await pass(MOTION.duration.slow * 2);
    expect(timing).not.toHaveBeenCalled();

    await screen.rerender(<Glider to={2} />);
    expect(timing).toHaveBeenCalledTimes(1);
  });

  it('still tells the end to who waits for it', async () => {
    const ended = jest.fn();
    await render(<Glider to={1} onEnd={ended} />);
    await pass(MOTION.duration.slow * 2);
    expect(ended).toHaveBeenCalled();
  });
});

describe('useRuns', () => {
  function Pair() {
    const [first, runFirst] = useRuns<{ by: number }>(EASE_IN_OUT);
    const [second, runSecond] = useRuns<{ by: number }>(EASE_IN_OUT);
    const same = first[0] && first[0].progress === second[0]?.progress;
    return (
      <Text
        onPress={() => {
          runFirst({ by: 1 });
          runSecond({ by: 2 });
        }}
      >
        {same ? 'juntas' : 'separadas'}
      </Text>
    );
  }

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('moves what was asked together on one clock', async () => {
    await render(<Pair />);
    await fireEvent.press(screen.getByText('separadas'));
    expect(screen.getByText('juntas')).toBeOnTheScreen();
  });
});

describe('useFollow', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    reduceMotion.mockResolvedValue(false);
  });
  afterEach(() => {
    jest.useRealTimers();
    reduceMotion.mockResolvedValue(true);
  });

  const mix = jest.fn((from: number, to: number, progress: number) =>
    progress >= 1 ? to : from + (to - from) * progress,
  );
  function Follower({ value, shape }: { value: number; shape: string }) {
    return <Text>{useFollow(value, shape, mix)}</Text>;
  }
  const follower = (value: number, shape: string, hidden = false) => (
    <Offstage value={hidden}>
      <Follower value={value} shape={shape} />
    </Offstage>
  );

  it('leaves from where it is after being cut off midway', async () => {
    await render(follower(0, 'a'));
    await pass(1);
    await screen.rerender(follower(100, 'b'));
    await pass(MOTION.duration.fast);
    await screen.rerender(follower(100, 'b', true));
    await screen.rerender(follower(100, 'b'));
    await screen.rerender(follower(200, 'b'));
    mix.mockClear();

    await screen.rerender(follower(300, 'c'));
    await pass(MOTION.duration.fast);
    expect(mix.mock.calls[0].slice(0, 2)).toEqual([200, 300]);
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
