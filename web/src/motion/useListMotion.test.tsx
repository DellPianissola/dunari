import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

  function Boxed({ rows }: { rows: number }) {
    const list = useListMotion<HTMLUListElement>();
    return (
      <div role="dialog">
        <ul ref={list} data-height={rows * ROW}>
          {Array.from({ length: rows }, (_, index) => (
            <li key={index} data-top={index * ROW} data-height={ROW}>
              {`row ${index}`}
            </li>
          ))}
        </ul>
        <footer>footer</footer>
        <aside>beside</aside>
      </div>
    );
  }
  function layOut(container: HTMLElement) {
    const list = container.querySelector('ul') as HTMLElement;
    const height = () =>
      Number(list.dataset.height) + (parseFloat(list.style.marginBottom) || 0);
    Object.defineProperty(screen.getByRole('dialog'), 'offsetHeight', {
      configurable: true,
      get: height,
    });
    screen.getByText('footer').getBoundingClientRect = () =>
      ({ top: height() }) as DOMRect;
    screen.getByText('beside').getBoundingClientRect = () =>
      ({ top: 0 }) as DOMRect;
    return list;
  }
  const animated = (played: Played[]) =>
    new Set(played.flatMap(({ frames }) => frames.flatMap(Object.keys)));

  it('grows without laying out: the box unclips and what is below slides down', () => {
    const played = stubMotion();
    const { rerender, container } = render(<Boxed rows={1} />);
    layOut(container);
    rerender(<Boxed rows={3} />);

    expect(animated(played).has('height')).toBe(false);
    expect(of(played, 'footer')[0].frames).toEqual([
      { transform: `translateY(${-2 * ROW}px)` },
      { transform: 'translateY(0px)' },
    ]);
    const box = played.find(({ element }) => element.role === 'dialog');
    expect(box?.frames[0]).toHaveProperty('clipPath');
  });

  function Outer({ rows }: { rows: number }) {
    const list = useListMotion<HTMLDivElement>();
    return (
      <div role="dialog">
        <div ref={list}>
          <section data-top={0}>
            <Inner rows={rows} />
          </section>
          <p data-top={rows * ROW}>after</p>
        </div>
      </div>
    );
  }
  function Inner({ rows }: { rows: number }) {
    const list = useListMotion<HTMLUListElement>();
    return (
      <ul ref={list} data-height={rows * ROW}>
        <li>row</li>
      </ul>
    );
  }

  it('lets the list that changed resize the box, and the one around it only take the new places', () => {
    const played = stubMotion();
    const { rerender } = render(<Outer rows={1} />);
    rerender(<Outer rows={3} />);

    expect(
      played.filter(({ element }) => element.role === 'dialog'),
    ).toHaveLength(1);
    expect(of(played, 'after')).toEqual([]);
  });

  it('leaves alone what the new size did not push', () => {
    const played = stubMotion();
    const { rerender, container } = render(<Boxed rows={1} />);
    layOut(container);
    rerender(<Boxed rows={3} />);
    rerender(<Boxed rows={1} />);

    expect(of(played, 'beside')).toEqual([]);
  });

  it('measures nothing again while the size stays', () => {
    stubMotion();
    const { rerender, container } = render(<Boxed rows={1} />);
    const list = layOut(container);
    const measured = vi.fn(() => ({ top: 0 }) as DOMRect);
    list.getBoundingClientRect = measured;
    rerender(<Boxed rows={1} />);

    expect(measured).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog').style.overflow).toBe('');
  });

  it('lets go of a shrink when the list leaves before it ends', () => {
    stubMotion();
    const { rerender, container, unmount } = render(<Boxed rows={3} />);
    const list = layOut(container);
    rerender(<Boxed rows={1} />);
    unmount();

    expect(list.style.marginBottom).toBe('');
  });

  it('holds its size while it shrinks, and lets go when the motion ends', () => {
    const played = stubMotion();
    const { rerender, container } = render(<Boxed rows={3} />);
    const list = layOut(container);
    rerender(<Boxed rows={1} />);

    expect(animated(played).has('height')).toBe(false);
    expect(list.style.marginBottom).toBe(`${2 * ROW}px`);
    expect(of(played, 'footer')[0].frames[1]).toEqual({
      transform: `translateY(${-2 * ROW}px)`,
    });
    played.find(({ element }) => element.role === 'dialog')?.animation.finish();
    expect(list.style.marginBottom).toBe('');
  });

  function Row({ wide }: { wide: boolean }) {
    const row = useListMotion<HTMLDivElement>({ inner: true });
    return (
      <div role="dialog">
        <div ref={row} data-height={wide ? ROW : 2 * ROW}>
          {wide ? null : <i>new</i>}
          <b data-left={wide ? 0 : 100} data-width={wide ? 200 : 100}>
            field
          </b>
        </div>
      </div>
    );
  }

  it('unclips a row that got wider, and never animates its width', () => {
    const played = stubMotion();
    const { container, rerender } = render(<List items={['a']} />);
    (container.querySelector('li') as HTMLElement).dataset.width = '100';
    rerender(<List items={['a']} />);
    (container.querySelector('li') as HTMLElement).dataset.width = '160';
    rerender(<List items={['a']} />);

    expect(of(played, 'a').at(-1)?.frames).toEqual([
      { transform: 'translate(0px, 0px)', clipPath: 'inset(0 60px 0 0)' },
      { transform: 'none', clipPath: 'inset(0 0px 0 0)' },
    ]);
  });

  it('only slides the fields of a row inside a form, and leaves the box to the form', () => {
    const played = stubMotion();
    const { rerender } = render(<Row wide />);
    rerender(<Row wide={false} />);

    expect(played.some(({ element }) => element.role === 'dialog')).toBe(false);
    expect(of(played, 'field')[0].frames).toEqual([
      { transform: 'translate(-100px, 0px)' },
      { transform: 'none' },
    ]);
  });

  it('moves what a child changed on its own, when the list is resized', () => {
    const resized: (() => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized.push(callback);
        }
        observe = () => undefined;
        disconnect = () => undefined;
      },
    );
    const played = stubMotion();
    const { container } = render(<List items={['a', 'b']} />);
    const [, b] = container.querySelectorAll('li');

    b.dataset.top = String(3 * ROW);
    resized.forEach((notify) => notify());

    expect(of(played, 'b')[0].frames[0].transform).toBe(
      `translate(0px, ${-2 * ROW}px)`,
    );
  });

  it('stays still for whoever asked for less motion', () => {
    const played = stubMotion(false);
    const { rerender, container } = render(<List items={['a', 'b']} />);
    rerender(<List items={['b']} />);

    expect(played).toHaveLength(0);
    expect(container.querySelector('[data-leaving]')).toBeNull();
  });
});
