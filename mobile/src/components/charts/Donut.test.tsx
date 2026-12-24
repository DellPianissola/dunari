import { screen } from '@testing-library/react-native';
import { inScreen, renderScreen } from '../../../testing/render';
import { Donut, type DonutSegment } from './Donut';

const HOME = { key: 'home', color: '#aa0000', weight: 3 };
const FOOD = { key: 'food', color: '#00aa00', weight: 1 };
const donut = (...segments: DonutSegment[]) => (
  <Donut label="Por categoria" segments={segments}>
    {null}
  </Donut>
);

const nodes = () =>
  screen.container.queryAll((node) =>
    Array.isArray(node.props.strokeDasharray),
  );
const arcs = () => nodes().map(({ props }) => props.stroke);
const swept = () =>
  nodes().map(({ props }) =>
    Number((1 - props.strokeDashoffset / props.strokeDasharray[0]).toFixed(2)),
  );

describe('Donut', () => {
  it('stacks the arcs from the top, the longest one underneath', async () => {
    await renderScreen(donut(HOME, FOOD));
    expect(swept()).toEqual([1, 0.75]);
  });

  it('moves the same arcs to the new sizes, down to nothing', async () => {
    const view = await renderScreen(donut(HOME, FOOD));
    const before = arcs();
    await view.rerender(
      inScreen(donut({ ...HOME, weight: 1 }, { ...FOOD, weight: 3 })),
    );
    expect(swept()).toEqual([1, 0.25]);
    expect(arcs()).toEqual(before);

    await view.rerender(
      inScreen(donut({ ...HOME, weight: 0 }, { ...FOOD, weight: 0 })),
    );
    expect(swept()).toEqual([0, 0]);
  });
});
