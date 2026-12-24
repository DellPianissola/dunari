import { between, clamp, smooth } from './math';
import { type Route, type StopKey, stopAt } from './route';

const FADE = 0.13;

export interface Elements {
  track: HTMLElement;
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  world: HTMLElement;
  bar: HTMLElement;
  pen: CanvasRenderingContext2D;
}

export function findElements(): Elements | null {
  const find = <T extends HTMLElement>(selector: string) =>
    document.querySelector<T>(selector);
  const track = find('.site-journey');
  const stage = find('.site-stage');
  const canvas = find<HTMLCanvasElement>('.site-canvas');
  const world = find('.site-world');
  const bar = find('.site-bar');
  const pen = canvas?.getContext('2d');
  if (!track || !stage || !canvas || !world || !bar || !pen) return null;
  return { track, stage, canvas, world, bar, pen };
}

export interface Page {
  stopFor(hash: string): StopKey | undefined;
  place(route: Route): void;
  follow(route: Route, scroll: number): void;
}

export function pageOf({ stage, world, bar }: Elements): Page {
  const chapters = [
    ...world.querySelectorAll<HTMLElement>('[data-chapter]'),
  ].map((element) => ({
    element,
    key: element.dataset.chapter as StopKey,
    night: element.classList.contains('site-night'),
  }));
  const links = [...bar.querySelectorAll<HTMLAnchorElement>('.site-route a')];
  let current: StopKey | null = null;

  function mark(stop: StopKey): void {
    if (stop === current) return;
    current = stop;
    const id = chapters.find(({ key }) => key === stop)?.element.id;
    for (const link of links) {
      if (link.hash === `#${id}`) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    }
  }

  return {
    stopFor: (hash) =>
      chapters.find(({ element }) => `#${element.id}` === hash)?.key,
    place(route) {
      for (const { element, key } of chapters) {
        const { x, y } = route.stops[key].at;
        element.style.left = `${Math.round(x)}px`;
        element.style.top = `${Math.round(y)}px`;
      }
    },
    follow(route, scroll) {
      const camera = route.camera(scroll);
      const { height } = route.view;
      const dawn = between(scroll, route.dawn.from, route.dawn.to);
      const stop = stopAt(route, scroll);
      mark(stop);
      world.style.transform = `translate3d(${-camera.x}px, ${-camera.y}px, 0)`;
      const overNight =
        stop === 'start' ||
        chapters.some(({ key, night }) => night && key === stop);
      bar.classList.toggle(
        'site-night',
        overNight &&
          dawn < 0.5 &&
          scroll > route.stops.installments.scroll - height * 0.7,
      );
      for (const { element, key } of chapters) {
        const away =
          Math.abs(camera.y - route.stops[key].at.y) / (height * FADE);
        const seen =
          key === 'start'
            ? smooth(between(dawn, 0.74, 0.95))
            : (1 - clamp(away)) * (1 - smooth(between(dawn, 0, 0.16)));
        element.style.opacity = String(seen);
      }
      stage.dataset.closing = String(dawn > 0.6);
    },
  };
}
