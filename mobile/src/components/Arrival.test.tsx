import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Text } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { animateInJs } from '../../testing/motion';
import { inScreen } from '../../testing/render';
import { Arrival, VEIL_ID } from './Arrival';

const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);
const veil = () =>
  screen.queryByTestId(VEIL_ID, { includeHiddenElements: true });
const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const arrive = () =>
  render(
    inScreen(
      <Arrival>
        <Text>mês</Text>
      </Arrival>,
    ),
  );

beforeEach(() => {
  animateInJs();
  jest.useFakeTimers();
  reduceMotion.mockResolvedValue(false);
});
afterEach(() => {
  jest.useRealTimers();
  reduceMotion.mockResolvedValue(true);
});

describe('Arrival', () => {
  it('lifts the splash off what is already there', async () => {
    await arrive();
    expect(screen.getByText('mês')).toBeOnTheScreen();
    expect(veil()).not.toBeNull();
    await pass(MOTION.duration.slow * 2);
    expect(veil()).toBeNull();
  });

  it('shows no splash when the system asks for less motion', async () => {
    reduceMotion.mockResolvedValue(true);
    await arrive();
    await pass(1);
    expect(veil()).toBeNull();
  });
});
