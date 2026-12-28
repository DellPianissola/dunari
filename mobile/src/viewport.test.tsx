import { act, render, screen } from '@testing-library/react-native';
import { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MOTION } from '../../brand/theme';
import { animateInJs, settle, unsettled } from '../testing/motion';
import type { ViewRef } from './components/layer';
import { Offstage } from './motion';
import {
  inView,
  useEntrance,
  useSeen,
  useViewport,
  ViewportContext,
} from './viewport';

afterEach(settle);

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

describe('useSeen', () => {
  const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);
  let top = 900;
  let measuring: () => void = () => {};
  let scroll = () => {};
  let resize = () => {};

  const measured = (y: () => number, height: number) =>
    ({
      measureInWindow: (tell: (...frame: number[]) => void) =>
        tell(0, y(), 300, height),
    }) as unknown as ViewRef;

  function Chart() {
    const { seen, ref } = useSeen();
    const grown = useEntrance(1, { from: 0, seen });
    useEffect(() => {
      ref.current = measured(() => {
        measuring();
        return top;
      }, 100);
    }, [ref]);
    return (
      <Animated.View testID="chart" style={{ opacity: grown }}>
        <Text>gráfico</Text>
      </Animated.View>
    );
  }

  function Page() {
    const room = useRef<ViewRef>(null);
    const { viewport, moved, resized } = useViewport(room);
    useEffect(() => {
      room.current = measured(() => 0, 700);
      scroll = moved;
      resize = resized;
    }, [room, moved, resized]);
    return (
      <ViewportContext value={viewport}>
        <View>
          <Chart />
        </View>
      </ViewportContext>
    );
  }

  const grown = () =>
    Number(StyleSheet.flatten(screen.getByTestId('chart').props.style).opacity);
  const pass = (ms: number) =>
    act(async () => {
      await jest.advanceTimersByTimeAsync(ms);
    });

  beforeEach(() => {
    animateInJs();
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
    expect(grown()).toBe(0);

    top = 300;
    await act(async () => scroll());
    await pass(MOTION.duration.fast);
    expect(grown()).toBeGreaterThan(0);
    expect(grown()).toBeLessThan(1);
    await pass(MOTION.duration.count * 2);
    expect(grown()).toBe(1);
  });

  it('measures once when the page stops resizing, not on every frame', async () => {
    reduceMotion.mockResolvedValue(false);
    await render(<Page />);
    await pass(1);
    let looks = 0;
    measuring = () => (looks += 1);
    for (let frame = 0; frame < 20; frame += 1) {
      resize();
      await pass(16);
    }
    expect(looks).toBe(0);
    await pass(MOTION.duration.fast);
    expect(looks).toBe(1);
    measuring = () => {};
  });

  it('is whole from the start when the system asks for less motion', async () => {
    await render(<Page />);
    await pass(1);
    expect(grown()).toBe(1);
  });

  it('waits for the first visit to a page mounted ahead, and only for that one', async () => {
    reduceMotion.mockResolvedValue(false);
    const deck = (offstage: boolean) => (
      <Offstage value={offstage}>
        <Chart />
      </Offstage>
    );
    await render(deck(true));
    await pass(1);
    expect(grown()).toBe(0);

    await screen.rerender(deck(false));
    await pass(MOTION.duration.fast);
    expect(grown()).toBeGreaterThan(0);
    expect(grown()).toBeLessThan(1);
    await pass(MOTION.duration.slow * 2);
    expect(grown()).toBe(1);

    await screen.rerender(deck(true));
    expect(grown()).toBe(1);
  });
});

describe('useEntrance', () => {
  function Bar({ to }: { to: number }) {
    const at = useEntrance(to, { from: 0, duration: MOTION.duration.count });
    return <Animated.View testID="bar" style={{ opacity: at }} />;
  }
  const at = () =>
    Number(StyleSheet.flatten(screen.getByTestId('bar').props.style).opacity);

  it('takes its time to draw and then follows a change quickly', async () => {
    const { pass } = unsettled();
    await render(<Bar to={1} />);
    await pass(MOTION.duration.slow * 1.5);
    expect(at()).toBeLessThan(1);
    await pass(MOTION.duration.count);
    expect(at()).toBe(1);

    await screen.rerender(<Bar to={0.5} />);
    await pass(MOTION.duration.slow * 1.5);
    expect(at()).toBe(0.5);
  });
});
