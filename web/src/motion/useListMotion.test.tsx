import { render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { type Played, restoreMotion, stubMotion } from '../../testing/motion';
import { useListMotion } from './useListMotion';

const ROW = 40;

function List({ items, order }: { items: string[]; order?: string }) {
  const list = useListMotion<HTMLUListElement>({ order });
  return (
    <ul ref={list}>
      {items.map((item, index) => (
        <li key={item} data-top={index * ROW} data-height={ROW}>
          {item}
        </li>
      ))}
    </ul>
  );
}

const of = (played: Played[], text: string) =>
  played.filter(({ element }) => element.textContent === text);

describe('useListMotion', () => {
  afterEach(restoreMotion);

  it('plays nothing on the first render', () => {
    const played = stubMotion();
    render(<List items={['a', 'b']} />);

    expect(played).toHaveLength(0);
  });

  it('slides a row from where it was to where it is', () => {
    const played = stubMotion();
    const { rerender } = render(<List items={['a', 'b']} />);
    rerender(<List items={['b', 'a']} />);

    expect(of(played, 'a')[0].frames[0].transform).toBe(
      `translate(0px, ${-ROW}px)`,
    );
    expect(of(played, 'b')[0].frames[0].transform).toBe(
      `translate(0px, ${ROW}px)`,
    );
  });

  it('leaves alone the rows that start and end off the screen', () => {
    const played = stubMotion();
    const many = Array.from({ length: 60 }, (_, index) => `row ${index}`);
    const { rerender } = render(<List items={many} />);
    rerender(
      <List
        items={[many[1], many[0], ...many.slice(2, 58), 'row 59', 'row 58']}
      />,
    );

    expect(played.map(({ element }) => element.textContent)).toEqual([
      'row 1',
      'row 0',
    ]);
  });

  it('fades a new row in and leaves the still ones alone', () => {
    const played = stubMotion();
    const { rerender } = render(<List items={['a']} />);
    rerender(<List items={['a', 'b']} />);

    expect(of(played, 'a')).toHaveLength(0);
    expect(of(played, 'b')[0].frames[0]).toMatchObject({ opacity: 0 });
  });

  it('keeps a removed row on screen until it has faded out', () => {
    const played = stubMotion();
    const { rerender, container } = render(<List items={['a', 'b']} />);
    rerender(<List items={['a']} />);

    const ghost = container.querySelector('[data-leaving]') as HTMLElement;
    expect(ghost).toHaveTextContent('b');
    expect(ghost).toHaveAttribute('aria-hidden', 'true');
    expect(ghost.style.top).toBe(`${ROW}px`);

    of(played, 'b')[0].animation.finish();
    expect(container.querySelector('[data-leaving]')).toBeNull();
  });

  it('comes from the side of the new month and leaves by the other', () => {
    const played = stubMotion();
    const { rerender } = render(<List items={['a']} order="2026-01" />);
    const slide = (text: string, frame: number) =>
      String(of(played, text)[0].frames[frame].transform);

    rerender(<List items={['b']} order="2026-02" />);
    expect(slide('b', 0)).toMatch(/^translateX\(\d/);
    expect(slide('a', 1)).toMatch(/^translateX\(-/);

    played.length = 0;
    rerender(<List items={['c']} order="2026-01" />);
    expect(slide('c', 0)).toMatch(/^translateX\(-/);
    expect(slide('b', 1)).toMatch(/^translateX\(\d/);
  });

  it('stays still for whoever asked for less motion', () => {
    const played = stubMotion(false);
    const { rerender, container } = render(<List items={['a', 'b']} />);
    rerender(<List items={['b']} />);

    expect(played).toHaveLength(0);
    expect(container.querySelector('[data-leaving]')).toBeNull();
  });
});
