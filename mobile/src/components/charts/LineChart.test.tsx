import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { MOTION } from '../../../../brand/theme';
import { settle, unsettled } from '../../../testing/motion';
import { inScreen, renderScreen } from '../../../testing/render';
import {
  LINE_MARKER_ID,
  LINE_PATH_ID,
  LineChart,
  MARKER_SIZE,
} from './LineChart';

afterEach(settle);

const chart = (highlight: number, values = [0, 50, 100]) => (
  <LineChart
    label="Acumulado"
    values={values}
    labels={['JAN', null, 'MAR']}
    highlight={highlight}
  />
);
const laid = () =>
  fireEvent(screen.getByLabelText('Acumulado'), 'layout', {
    nativeEvent: { layout: { width: 300, height: 96 } },
  });
const line = () =>
  screen.getByTestId(LINE_PATH_ID, { includeHiddenElements: true }).props
    .d as string;
const MARKER_HALF = MARKER_SIZE / 2;
const marker = () => {
  const { transform } = StyleSheet.flatten(
    screen.getByTestId(LINE_MARKER_ID).props.style,
  );
  const moves = Object.assign({}, ...(transform as object[])) as {
    translateX: number;
    translateY: number;
  };
  return { x: moves.translateX, y: moves.translateY };
};
const markerX = () => marker().x;
const lineHeightAt = (x: number) => {
  const points = line()
    .slice(1)
    .split('L')
    .map((point) => point.split(' ').map(Number));
  const next = points.findIndex(([at]) => at >= x);
  const [fromX, fromY] = points[next - 1];
  const [toX, toY] = points[next];
  return fromY + ((toY - fromY) * (x - fromX)) / (toX - fromX);
};

describe('LineChart', () => {
  it('marks the highlighted month on the line', async () => {
    await renderScreen(chart(2));
    expect(screen.queryByTestId(LINE_MARKER_ID)).toBeNull();

    await laid();
    expect(markerX()).toBeGreaterThan(150);
    expect(screen.getByText('MAR')).toBeOnTheScreen();
    expect(screen.queryByText('FEV')).toBeNull();
  });

  it('slides the mark to the new month instead of jumping', async () => {
    const { pass } = unsettled();
    const view = await renderScreen(chart(2));
    await pass(1);
    await laid();
    await pass(MOTION.duration.slow * 2);
    const from = markerX();

    await view.rerender(inScreen(chart(0)));
    await pass(MOTION.duration.slow / 2);
    expect(markerX()).toBeLessThan(from);
    expect(markerX()).toBeGreaterThan(20);
    await pass(MOTION.duration.slow * 2);
    expect(markerX()).toBeLessThan(20);
  });

  it('reshapes the line into another year instead of swapping it', async () => {
    const { pass } = unsettled();
    const view = await renderScreen(chart(2));
    await pass(1);
    await laid();
    await pass(MOTION.duration.slow * 2);
    const before = line();

    await view.rerender(inScreen(chart(0, [100, 20, 60])));
    await pass(MOTION.duration.slow / 2);
    const between = line();
    expect(between).not.toBe(before);
    await pass(MOTION.duration.slow * 2);
    expect(line()).not.toBe(between);
    expect(line()).not.toBe(before);
  });

  it('keeps the mark on the line while the line reshapes', async () => {
    const { pass } = unsettled();
    const view = await renderScreen(chart(2));
    await pass(1);
    await laid();
    await pass(MOTION.duration.slow * 2);
    const from = markerX();

    await view.rerender(inScreen(chart(0, [100, 20, 60])));
    await pass(MOTION.duration.slow / 4);
    const { x, y } = marker();
    expect(x).toBeLessThan(from);
    expect(x).toBeGreaterThan(20);
    expect(y + MARKER_HALF).toBeCloseTo(lineHeightAt(x + MARKER_HALF), 0);
    for (let step = 0; step < 8; step += 1) {
      await pass(MOTION.duration.slow / 4);
    }
    expect(markerX()).toBeLessThan(20);
  });

  it('keeps the line as it is while only the month changes', async () => {
    const { pass } = unsettled();
    const view = await renderScreen(chart(2));
    await pass(1);
    await laid();
    await pass(MOTION.duration.slow * 2);
    const before = line();

    await view.rerender(inScreen(chart(0)));
    await pass(MOTION.duration.slow / 2);
    expect(line()).toBe(before);
  });
});
