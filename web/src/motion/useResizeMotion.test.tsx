import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Played, restoreMotion, stubMotion } from '../../testing/motion';
import { useResizeMotion } from './useResizeMotion';

let remember: () => void;

function Host({ open }: { open: boolean }) {
  const motion = useResizeMotion<HTMLDivElement, HTMLDivElement>(open);
  const tall = motion.shown;
  remember = motion.remember;
  return (
    <section
      role="dialog"
      data-top={tall ? 70 : 100}
      data-height={tall ? 260 : 200}
    >
      <form>
        <div ref={motion.anchor} data-top={tall ? 110 : 140}>
          choice
        </div>
        {tall && (
          <div ref={motion.row} data-top={150}>
            field
          </div>
        )}
        <div data-top={tall ? 210 : 180}>footer</div>
      </form>
      <p data-top={tall ? 240 : 210}>below</p>
    </section>
  );
}

const of = (played: Played[], text: string) =>
  played.filter(({ element }) => element.textContent === text).at(-1);

const boxOf = (played: Played[]) =>
  played.filter(({ element }) => element.tagName === 'SECTION').at(-1);

describe('useResizeMotion', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function rect(this: HTMLElement) {
        return {
          top: Number(this.dataset.top ?? 0),
          height: Number(this.dataset.height ?? 0),
        } as DOMRect;
      },
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    restoreMotion();
  });

  it('moves the box and what comes after with transforms when a row comes in', () => {
    const played = stubMotion();
    const { rerender } = render(<Host open={false} />);
    remember();
    rerender(<Host open />);

    expect(boxOf(played)?.frames[0]).toEqual({
      transform: 'translateY(30px)',
      clipPath: 'inset(0 0 60px 0 round 0px)',
    });
    expect(of(played, 'choice')).toBeUndefined();
    expect(of(played, 'field')?.frames).toEqual([
      { opacity: 0 },
      { opacity: 1 },
    ]);
    expect(of(played, 'footer')?.frames[0]).toEqual({
      transform: 'translateY(-60px)',
    });
    expect(of(played, 'below')?.frames[0]).toEqual({
      transform: 'translateY(-60px)',
    });
  });

  it('keeps the row until it has faded and the rest has closed over it', () => {
    const played = stubMotion();
    const { rerender } = render(<Host open />);
    rerender(<Host open={false} />);

    expect(screen.getByText('field')).toBeInTheDocument();
    expect(of(played, 'field')?.frames).toEqual([
      { opacity: 1 },
      { opacity: 0 },
    ]);
    expect(of(played, 'footer')?.frames.at(-1)).toEqual({
      transform: 'translateY(-60px)',
    });
    expect(boxOf(played)?.frames.at(-1)).toMatchObject({
      clipPath: 'inset(0 0 60px 0 round 0px)',
    });

    act(() => boxOf(played)?.animation.finish());
    expect(screen.queryByText('field')).toBeNull();
  });

  it('opens and closes at once with motion reduced', () => {
    const played = stubMotion(false);
    const { rerender } = render(<Host open={false} />);
    remember();
    rerender(<Host open />);
    rerender(<Host open={false} />);

    expect(screen.queryByText('field')).toBeNull();
    expect(played).toHaveLength(0);
  });
});
