import { describe, expect, it } from 'vitest';
import { renderUi } from '../../testing/render';
import { AreaLine, Donut, PairedBars } from './charts';

describe('AreaLine', () => {
  it('puts the dot on the highlighted month, not on the last one', () => {
    const { container } = renderUi(
      <AreaLine
        values={[0, 150, 100, 50, 0]}
        labels={['A', 'B', 'C', 'D', 'E']}
        highlight={1}
      />,
    );

    const marker = container.querySelector<HTMLElement>('.dunari-area-marker');
    expect(marker?.style.getPropertyValue('--x')).toBe('25');
    expect(marker?.style.getPropertyValue('--y')).toBe('8');
  });

  it('draws no dot for a month the series does not have', () => {
    const { container } = renderUi(
      <AreaLine values={[]} labels={[]} highlight={3} />,
    );

    expect(container.querySelector('.dunari-area-dot')).toBeNull();
  });
});

describe('Donut', () => {
  it('draws one arc per slice with a value, after the track', () => {
    const { container } = renderUi(
      <Donut
        slices={[
          { key: 'a', value: 300, color: 'red' },
          { key: 'b', value: 0, color: 'blue' },
          { key: 'c', value: 100, color: 'green' },
        ]}
      />,
    );

    const arcs = [...container.querySelectorAll('circle')].slice(1);
    expect(arcs.map((arc) => arc.getAttribute('stroke'))).toEqual([
      'red',
      'green',
    ]);
  });
});

describe('PairedBars', () => {
  it('sizes each bar against the tallest one', () => {
    const { container } = renderUi(
      <PairedBars
        rows={[
          { label: 'JAN', income: 200, expense: 100 },
          { label: 'FEV', income: 0, expense: 50 },
        ]}
      />,
    );

    const heights = [...container.querySelectorAll<HTMLElement>('span')].map(
      (bar) => bar.style.getPropertyValue('--bar'),
    );
    expect(heights).toEqual(['100%', '50%', '0%', '25%']);
  });
});
