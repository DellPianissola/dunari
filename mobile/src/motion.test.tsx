import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, Text } from 'react-native';
import { MOTION } from '../../brand/theme';
import { animateInJs } from '../testing/motion';
import { useGlide } from './motion';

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
