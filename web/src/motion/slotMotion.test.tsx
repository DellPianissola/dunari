import { render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { type Played, restoreMotion, stubMotion } from '../../testing/motion';
import { slot, slotMotion } from './slotMotion';

interface Props {
  title: string;
  navLeft: number;
  action?: boolean;
  width?: number;
}

function hostOf() {
  const useMotion = slotMotion();
  return function Host({ title, navLeft, action, width = 800 }: Props) {
    const host = useMotion<HTMLElement>();
    return (
      <header ref={host} data-width={width}>
        <h1 {...slot(`title:${title}`)}>{title}</h1>
        <div {...slot('nav')} data-left={navLeft}>
          nav
        </div>
        {action && <div {...slot('action')}>action</div>}
      </header>
    );
  };
}

const of = (played: Played[], text: string) =>
  played.filter(({ element }) => element.textContent === text);

describe('slotMotion', () => {
  afterEach(restoreMotion);

  it('plays nothing on the first mount nor on a re-render', () => {
    const played = stubMotion();
    const Host = hostOf();
    const { rerender } = render(<Host key="a" title="A" navLeft={100} />);
    rerender(<Host key="a" title="A" navLeft={140} />);

    expect(played).toHaveLength(0);
  });

  it('slides a slot from where the last host left it', () => {
    const played = stubMotion();
    const Host = hostOf();
    const { rerender } = render(<Host key="a" title="A" navLeft={100} />);
    rerender(<Host key="a" title="A" navLeft={140} />);
    rerender(<Host key="b" title="A" navLeft={60} />);

    expect(of(played, 'nav')[0].frames[0].transform).toBe(
      'translate(80px, 0px)',
    );
    expect(of(played, 'A')).toHaveLength(0);
  });

  it('fades out what the new host lacks and fades in what it adds', () => {
    const played = stubMotion();
    const Host = hostOf();
    const { rerender, container } = render(
      <Host key="a" title="A" navLeft={0} action />,
    );
    rerender(<Host key="b" title="B" navLeft={0} />);

    const ghosts = [...container.querySelectorAll('[data-leaving]')];
    expect(ghosts.map((ghost) => ghost.textContent)).toEqual(['A', 'action']);
    expect(of(played, 'B')[0].frames[0]).toMatchObject({ opacity: 0 });

    rerender(<Host key="c" title="B" navLeft={0} action />);
    const entered = of(played, 'action').filter(
      ({ element }) => !element.hasAttribute('data-leaving'),
    );
    expect(entered[0].frames[0]).toMatchObject({ opacity: 0 });
  });

  it('does not compare hosts of different widths', () => {
    const played = stubMotion();
    const Host = hostOf();
    const { rerender } = render(<Host key="a" title="A" navLeft={100} />);
    rerender(<Host key="b" title="A" navLeft={60} width={400} />);

    expect(played).toHaveLength(0);
  });

  it('keeps each motion to its own hosts', () => {
    const played = stubMotion();
    const First = hostOf();
    const Second = hostOf();
    const { rerender } = render(<First key="a" title="A" navLeft={100} />);
    rerender(<Second key="b" title="A" navLeft={60} />);

    expect(of(played, 'nav')).toHaveLength(0);
  });
});
