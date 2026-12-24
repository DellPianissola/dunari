import { act, render, screen } from '@testing-library/react-native';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';
import { MOTION } from '../../brand/theme';
import type { ViewRef } from './components/layer';
import {
  inView,
  useChartTween,
  useViewport,
  ViewportContext,
} from './viewport';

const ROOM = { x: 0, y: 100, width: 360, height: 500 };
const at = (y: number) => ({ x: 0, y, width: 300, height: 100 });

describe('inView', () => {
  it('waits until a good part of the chart is on screen', () => {
    expect(inView(at(300), ROOM)).toBe(true);
    expect(inView(at(590), ROOM)).toBe(false);
    expect(inView(at(560), ROOM)).toBe(true);
    expect(inView(at(10), ROOM)).toBe(false);
  });
});

describe('useChartTween', () => {
  const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);
  let top = 900;
  let scroll = () => {};

  const measured = (y: () => number, height: number) =>
    ({
      measureInWindow: (tell: (...frame: number[]) => void) =>
        tell(0, y(), 300, height),
    }) as unknown as ViewRef;

  function Chart() {
    const { figures, ref } = useChartTween({ size: 80 });
    useEffect(() => {
      ref.current = measured(() => top, 100);
    }, [ref]);
    return <Text>{Math.round(figures.size ?? 0)}</Text>;
  }

  function Page() {
    const room = useRef<ViewRef>(null);
    const { viewport, moved } = useViewport(room);
    useEffect(() => {
      room.current = measured(() => 0, 700);
      scroll = moved;
    }, [room, moved]);
    return (
      <ViewportContext value={viewport}>
        <View>
          <Chart />
        </View>
      </ViewportContext>
    );
  }

  const pass = (ms: number) =>
    act(async () => {
      await jest.advanceTimersByTimeAsync(ms);
    });

  beforeEach(() => {
    jest.useFakeTimers();
    top = 900;
  });
  afterEach(() => {
    jest.useRealTimers();
    reduceMotion.mockResolvedValue(true);
  });

  it('grows only once the scroll brings the chart in', async () => {
    reduceMotion.mockResolvedValue(false);
    const warm = await render(<Page />);
    await pass(1);
    await warm.rerender(<Page key="again" />);
    await act(async () => scroll());
    await pass(MOTION.duration.count * 2);
    expect(screen.getByText('0')).toBeOnTheScreen();

    top = 300;
    await act(async () => scroll());
    await pass(MOTION.duration.fast);
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.queryByText('80')).toBeNull();
    await pass(MOTION.duration.count * 2);
    expect(screen.getByText('80')).toBeOnTheScreen();
  });

  it('is whole from the start when the system asks for less motion', async () => {
    await render(<Page />);
    await pass(1);
    expect(screen.getByText('80')).toBeOnTheScreen();
  });
});
