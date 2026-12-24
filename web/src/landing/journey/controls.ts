import type { StopKey } from './route';

const SWIPE_GAIN = 1.8;
const KEY_STEP = 0.45;

export interface Travel {
  stopFor(hash: string): StopKey | undefined;
  travelTo(stop: StopKey, behavior: ScrollBehavior): void;
}

function followLinks(stage: HTMLElement, travel: Travel): void {
  stage.addEventListener('click', (event) => {
    const link = (event.target as Element).closest('a');
    const stop = link?.hash ? travel.stopFor(link.hash) : undefined;
    if (!link || !stop || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    event.preventDefault();
    window.history.replaceState(null, '', link.hash);
    travel.travelTo(stop, 'smooth');
  });
}

function followFocus(world: HTMLElement, travel: Travel): void {
  world.addEventListener('focusin', ({ target }) => {
    const chapter = (target as Element).closest<HTMLElement>('[data-chapter]');
    if (!chapter || !(target as Element).matches(':focus-visible')) return;
    travel.travelTo(chapter.dataset.chapter as StopKey, 'smooth');
  });
}

function walkWithArrows(stage: HTMLElement): void {
  window.addEventListener('keydown', (event) => {
    const way = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!way || event.altKey || event.ctrlKey || event.metaKey) return;
    window.scrollBy({
      top: way * stage.clientWidth * KEY_STEP,
      behavior: 'smooth',
    });
  });
}

function walkWithWheel(stage: HTMLElement): void {
  stage.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY))
        return;
      event.preventDefault();
      window.scrollBy(0, event.deltaX);
    },
    { passive: false },
  );
}

function walkWithFinger(stage: HTMLElement): void {
  let finger = { x: 0, y: 0 };
  stage.addEventListener(
    'touchstart',
    ({ touches: [touch] }) => {
      finger = { x: touch.clientX, y: touch.clientY };
    },
    { passive: true },
  );
  stage.addEventListener(
    'touchmove',
    ({ touches: [touch] }) => {
      const dx = finger.x - touch.clientX;
      const dy = finger.y - touch.clientY;
      if (Math.abs(dx) > Math.abs(dy)) window.scrollBy(0, dx * SWIPE_GAIN);
      finger = { x: touch.clientX, y: touch.clientY };
    },
    { passive: true },
  );
}

export function wireControls(
  stage: HTMLElement,
  world: HTMLElement,
  travel: Travel,
): void {
  followLinks(stage, travel);
  followFocus(world, travel);
  walkWithArrows(stage);
  walkWithWheel(stage);
  walkWithFinger(stage);
}
