import { fireEvent } from '@testing-library/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderPage } from '../../prerender/render';
import { CHAPTERS } from '../texts';
import { startJourney } from './journey';
import { postcards } from './postcards';
import { planRoute } from './route';

const VIEW = { width: 1200, height: 800 };
const route = planRoute(VIEW);
const root = document.documentElement;
const scrollTo = vi.fn();
const scrollBy = vi.fn();

function fakePen(): CanvasRenderingContext2D {
  return new Proxy({} as CanvasRenderingContext2D, {
    get: () => () => ({ addColorStop: () => undefined }),
    set: () => true,
  });
}

function open({ still = false, pen = fakePen() as unknown } = {}): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: still && query.includes('reduced-motion'),
    addEventListener: () => undefined,
  }));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    pen as never,
  );
  startJourney();
}

function spyPen(method: string) {
  const calls = vi.fn();
  const pen = new Proxy(fakePen(), {
    get: (target, name) =>
      name === method
        ? (...args: unknown[]) => {
            calls(...args);
            return { addColorStop: () => undefined };
          }
        : Reflect.get(target, name),
  });
  return { pen, calls };
}

function openPlaying(pen: CanvasRenderingContext2D) {
  let next: FrameRequestCallback = () => undefined;
  let see: (entries: { isIntersecting: boolean }[]) => void = () => undefined;
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
    next = run;
    return 1;
  });
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(notify: typeof see) {
        see = notify;
      }
      observe() {}
    },
  );
  open({ pen });
  see([{ isIntersecting: true }]);
  let now = 1000;
  return (frames: number) => {
    for (let frame = 0; frame < frames; frame += 1) next((now += 1000 / 60));
  };
}

describe('startJourney', () => {
  beforeEach(() => {
    document.body.innerHTML = renderPage('/index.html', null, {}).body;
    vi.stubGlobal('scrollTo', scrollTo);
    vi.stubGlobal('scrollBy', scrollBy);
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
      },
    );
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(
      VIEW.width,
    );
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(
      VIEW.height,
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    scrollTo.mockClear();
    scrollBy.mockClear();
    delete root.dataset.journey;
    delete root.dataset.postcards;
  });

  it('hangs still pictures for who asked for less motion', () => {
    open({ still: true });
    expect(root.dataset.journey).toBeUndefined();
    expect(document.querySelectorAll('.site-world canvas')).toHaveLength(
      Object.keys(postcards(route)).length,
    );
    window.dispatchEvent(new Event('resize'));
    expect(document.querySelectorAll('.site-world canvas')).toHaveLength(
      Object.keys(postcards(route)).length,
    );
  });

  it('keeps the plain page where there is no canvas', () => {
    open({ pen: null });
    expect(root.dataset.journey).toBeUndefined();
  });

  it('makes the page as long as the crossing', () => {
    open();
    expect(root.dataset.journey).toBe('');
    expect(
      document.querySelector<HTMLElement>('.site-journey')?.style.height,
    ).toBe(`${route.length + VIEW.height}px`);
  });

  it('draws every frame while walking and half of them at rest', () => {
    const { pen, calls } = spyPen('createLinearGradient');
    const play = openPlaying(pen);
    const drawn = (frames: number) => {
      calls.mockClear();
      play(frames);
      return calls.mock.calls.length;
    };
    expect(drawn(60)).toBe(30);
    vi.stubGlobal('scrollY', 2000);
    expect(drawn(20)).toBe(20);
  });

  it('brings the worm back turned around, and backing up while in sight', () => {
    const { pen, calls } = spyPen('scale');
    const play = openPlaying(pen);
    const { from, to } = route.leap;
    const headingAt = (scroll: number) => {
      vi.stubGlobal('scrollY', scroll);
      play(200);
      calls.mockClear();
      play(4);
      return calls.mock.calls.find(
        ([x, y]) => Math.abs(x) === 1 && y === 1,
      )?.[0];
    };
    const middle = (from + to) / 2;
    expect(headingAt(middle)).toBe(1);
    expect(headingAt(middle - 100)).toBe(1);
    expect(headingAt(to + 300)).toBeUndefined();
    expect(headingAt(middle)).toBe(-1);
    expect(headingAt(middle + 100)).toBe(-1);
  });

  it('travels to the chapter of a link', () => {
    open();
    const link = document.querySelector(`a[href="#${CHAPTERS.year.id}"]`)!;
    fireEvent.click(link);
    expect(scrollTo).toHaveBeenLastCalledWith({
      top: route.stops.year.scroll,
      behavior: 'smooth',
    });
  });

  it('walks with the arrow keys and with a sideways wheel', () => {
    open();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(scrollBy.mock.lastCall?.[0].top).toBeGreaterThan(0);
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(scrollBy.mock.lastCall?.[0].top).toBeLessThan(0);
    fireEvent.wheel(document.querySelector('.site-stage')!, { deltaX: 40 });
    expect(scrollBy).toHaveBeenLastCalledWith(0, 40);
  });

  it('walks with a finger dragged sideways, not with one going down', () => {
    open();
    const stage = document.querySelector('.site-stage')!;
    const touch = (clientX: number, clientY: number) => ({
      touches: [{ clientX, clientY }],
    });
    fireEvent.touchStart(stage, touch(300, 300));
    fireEvent.touchMove(stage, touch(300, 200));
    expect(scrollBy).not.toHaveBeenCalled();
    fireEvent.touchMove(stage, touch(250, 200));
    expect(scrollBy.mock.lastCall?.[1]).toBeGreaterThan(0);
  });
});
