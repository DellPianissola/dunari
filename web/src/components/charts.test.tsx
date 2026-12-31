import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderUi } from '../../testing/render';
import { AreaLine, Donut, PairedBars, StackedBar } from './charts';

const slice = (name: string, cents: number, color: string) => ({
  key: name,
  name,
  cents,
  color,
  percent: 25,
});
const tip = () => document.querySelector('.dunari-tip');

describe('chart values on hover', () => {
  it('shows both bars of the month and hides on the way out', () => {
    renderUi(
      <PairedBars
        rows={[{ label: 'JAN', title: 'Janeiro', first: 20000, second: 10000 }]}
      />,
    );
    const month = screen.getByText('JAN').parentElement as HTMLElement;
    expect(tip()).toBeEmptyDOMElement();
    fireEvent.mouseEnter(month);
    expect(tip()).toHaveTextContent('JaneiroEntradasR$ 200,00GastosR$ 100,00');
    fireEvent.mouseLeave(month);
    expect(tip()).toBeEmptyDOMElement();
  });

  it('shows the balance of the month under the pointer', () => {
    const { container } = renderUi(
      <AreaLine
        values={[100, -5000]}
        labels={['A', 'B']}
        titles={['Janeiro', 'Fevereiro']}
        highlight={0}
      />,
    );
    fireEvent.mouseEnter(container.querySelectorAll('.dunari-area-zone')[1]);
    expect(tip()).toHaveTextContent('Fevereiro-R$ 50,00');
    expect(container.querySelector('.dunari-area-hover')).not.toBeNull();
  });

  it.each([
    ['donut', Donut, 'circle[stroke="red"]'],
    ['stacked bar', StackedBar, '.dunari-stacked span'],
  ])('names the slice of the %s', (_, Chart, part) => {
    const { container } = renderUi(
      <Chart slices={[slice('Moradia', 30000, 'red')]} />,
    );
    fireEvent.mouseEnter(container.querySelector(part) as Element);
    expect(tip()).toHaveTextContent('MoradiaR$ 300,0025%');
  });
});

describe('AreaLine', () => {
  it('puts the dot on the highlighted month, not on the last one', () => {
    const { container } = renderUi(
      <AreaLine
        values={[0, 150, 100, 50, 0]}
        labels={['A', 'B', 'C', 'D', 'E']}
        titles={['Aa', 'Bb', 'Cc', 'Dd', 'Ee']}
        highlight={1}
      />,
    );

    const marker = container.querySelector<HTMLElement>('.dunari-area-marker');
    expect(marker?.style.getPropertyValue('--x')).toBe('25');
    expect(marker?.style.getPropertyValue('--y')).toBe('8');
  });

  it('draws no dot for a month the series does not have', () => {
    const { container } = renderUi(
      <AreaLine values={[]} labels={[]} titles={[]} highlight={3} />,
    );

    expect(container.querySelector('.dunari-area-dot')).toBeNull();
  });
});

type Slices = Parameters<typeof Donut>[0]['slices'];

function Months({ first, second }: { first: Slices; second: Slices }) {
  const [moved, setMoved] = useState(false);
  return (
    <>
      <button onClick={() => setMoved(true)}>trocar</button>
      <Donut slices={moved ? second : first} />
    </>
  );
}

describe('Donut', () => {
  const arcsOf = (container: HTMLElement) =>
    [...container.querySelectorAll('circle')].slice(1);
  const drawn = (arc: Element) =>
    Number(arc.getAttribute('stroke-dasharray')?.split(' ')[0]);

  it('draws one arc per slice with a value, after the track', () => {
    const { container } = renderUi(
      <Donut
        slices={[
          slice('a', 300, 'red'),
          slice('b', 0, 'blue'),
          slice('c', 100, 'green'),
        ]}
      />,
    );

    expect(arcsOf(container).map((arc) => arc.getAttribute('stroke'))).toEqual([
      'red',
      'green',
    ]);
  });

  it('keeps each arc in its place when the slices trade ranks', () => {
    const { container } = renderUi(
      <Months
        first={[slice('a', 300, 'red'), slice('b', 100, 'blue')]}
        second={[slice('b', 500, 'blue'), slice('a', 100, 'red')]}
      />,
    );
    const before = arcsOf(container);

    fireEvent.click(screen.getByText('trocar'));

    const after = arcsOf(container);
    after.forEach((arc, rank) => expect(arc).toBe(before[rank]));
    expect(after.map((arc) => arc.getAttribute('stroke'))).toEqual([
      'blue',
      'red',
    ]);
    expect(drawn(after[0])).toBeGreaterThan(drawn(after[1]));
  });

  it('closes the arc of a slice that left instead of dropping it', () => {
    const { container } = renderUi(
      <Months
        first={[slice('a', 300, 'red'), slice('b', 100, 'blue')]}
        second={[slice('a', 300, 'red')]}
      />,
    );
    const [, second] = arcsOf(container);

    fireEvent.click(screen.getByText('trocar'));

    expect(arcsOf(container)[1]).toBe(second);
    expect(drawn(second)).toBe(0);
    fireEvent.mouseEnter(second);
    expect(tip()).toBeEmptyDOMElement();
  });
});

describe('Donut, a month with more slices', () => {
  it('marks the arc that came later, so it grows from nothing', () => {
    const { container } = renderUi(
      <Months
        first={[slice('a', 300, 'red')]}
        second={[slice('a', 300, 'red'), slice('b', 100, 'blue')]}
      />,
    );

    fireEvent.click(screen.getByText('trocar'));

    const [, kept, late] = [...container.querySelectorAll('circle')];
    expect(kept).not.toHaveAttribute('data-late');
    expect(late).toHaveAttribute('data-late');
  });
});

describe('PairedBars', () => {
  it('sizes each bar against the tallest one', () => {
    const { container } = renderUi(
      <PairedBars
        rows={[
          { label: 'JAN', title: 'Janeiro', first: 200, second: 100 },
          { label: 'FEV', title: 'Fevereiro', first: 0, second: 50 },
        ]}
      />,
    );

    const heights = [...container.querySelectorAll<HTMLElement>('span')].map(
      (bar) => bar.style.getPropertyValue('--bar'),
    );
    expect(heights).toEqual(['100%', '50%', '0%', '25%']);
  });
});
