import { useEffect, useLayoutEffect, useRef } from 'react';
import { SPACING } from '../../../brand/theme';
import { MOTION } from '../theme';
import { after, BOX, clip, lift } from './box';
import { canAnimate, play } from './flip';
import {
  enter,
  GHOST,
  leave,
  moveAll,
  type Place,
  placeOf,
  type Step,
} from './places';

const RESIZE = 'dunari-list-resize';
const REACH = `${BOX}, main`;
const LIST = 'data-motion-list';
const RESIZING = { duration: MOTION.duration.slow, easing: MOTION.easeOut };
const STEP = SPACING[7];
const DROP = `translateY(${-SPACING[4]}px)`;
const aside = (direction: number) => `translateX(${direction * STEP}px)`;

interface Options {
  order?: string;
  moving?: KeyframeAnimationOptions;
  inner?: boolean;
}

function itemsOf(root: HTMLElement): HTMLElement[] {
  return (Array.from(root.children) as HTMLElement[]).filter(
    (item) => !item.hasAttribute(GHOST),
  );
}

const placesOf = (root: HTMLElement) =>
  new Map(itemsOf(root).map((item) => [item, placeOf(item)]));

function onScreen(top: number) {
  return (...places: Place[]) =>
    top + Math.min(...places.map((place) => place.top)) < window.innerHeight &&
    top + Math.max(...places.map((place) => place.top + place.height)) >= 0;
}

function originOf([first]: Iterable<HTMLElement>): number {
  return first?.offsetParent?.getBoundingClientRect().top ?? 0;
}

const boxOf = (root: HTMLElement) => root.closest<HTMLElement>(BOX);

interface State {
  places: Map<HTMLElement, Place> | null;
  rested: number;
  width: number;
}

const states = new WeakMap<HTMLElement, State>();

// The list that changed resizes the box: the ones around it only take the new places.
function rebase(root: HTMLElement) {
  const box = boxOf(root);
  for (
    let outer = root.parentElement?.closest<HTMLElement>(`[${LIST}]`);
    outer && boxOf(outer) === box;
    outer = outer.parentElement?.closest<HTMLElement>(`[${LIST}]`)
  ) {
    const state = states.get(outer);
    if (state) state.places = null;
  }
}

const belowOf = (root: HTMLElement) =>
  after(root, root.closest<HTMLElement>(REACH) ?? root.parentElement ?? root);

interface Laid {
  box: { top: number; height: number } | null;
  outer: number;
  tops: number[];
}

function laid(
  root: HTMLElement,
  box: HTMLElement | null,
  below: HTMLElement[],
): Laid {
  const origin = box?.getBoundingClientRect().top ?? 0;
  return {
    box: box && { top: box.offsetTop, height: box.offsetHeight },
    outer: (box ?? root.parentElement ?? root).offsetHeight,
    tops: below.map((element) => element.getBoundingClientRect().top - origin),
  };
}

const holds = new WeakMap<HTMLElement, () => void>();

function resizeBox(
  box: HTMLElement,
  frames: Keyframe[],
  timing: KeyframeAnimationOptions,
): Animation {
  const animation = play(box, RESIZE, frames, timing);
  const free = () => {
    const busy = box
      .getAnimations()
      .some((other) => other.id === RESIZE && other !== animation);
    if (!busy) box.style.overflow = '';
  };
  box.style.overflow = 'hidden';
  animation.addEventListener('finish', free);
  animation.addEventListener('cancel', free);
  return animation;
}

function release(root: HTMLElement) {
  holds.get(root)?.();
  holds.delete(root);
}

// Animating height lays the page out on every frame: only transform and clip-path here.
function resize(root: HTMLElement, was: number): number {
  const now = root.offsetHeight;
  const grown = now - was;
  if (grown === 0) return now;
  release(root);
  rebase(root);
  const top = root.getBoundingClientRect().top;
  if (top + Math.min(was, now) > window.innerHeight) return now;

  const box = boxOf(root);
  const below = belowOf(root);
  // A row sliding inside the box overflows it: its scroll bars would count as size.
  const overflow = box?.style.overflow ?? '';
  if (box) box.style.overflow = 'hidden';
  const after = laid(root, box, below);
  root.style.marginBottom = `${-grown}px`;
  const before = laid(root, box, below);
  if (box) box.style.overflow = overflow;

  const moved = below.flatMap((element, index) => {
    const by = after.tops[index] - before.tops[index];
    return by === 0 ? [] : [{ element, by }];
  });
  const frame =
    box && before.box && after.box
      ? { box, was: before.box, now: after.box }
      : null;
  const slide = (
    path: (by: number) => [number, number],
    timing: KeyframeAnimationOptions,
  ) =>
    moved.map(({ element, by }) =>
      play(
        element,
        RESIZE,
        path(by).map((y) => ({ transform: lift(y) })),
        timing,
      ),
    );

  const holding =
    grown < 0 &&
    before.outer - after.outer === -grown &&
    (frame !== null || moved.length > 0);
  if (!holding) {
    root.style.marginBottom = '';
    const playing = slide((by) => [-by, 0], RESIZING);
    if (frame && grown > 0) {
      playing.push(
        resizeBox(
          frame.box,
          [
            {
              transform: lift(frame.was.top - frame.now.top),
              clipPath: clip(frame.box, frame.now.height - frame.was.height),
            },
            { transform: lift(0), clipPath: clip(frame.box, 0) },
          ],
          RESIZING,
        ),
      );
    }
    holds.set(root, () => playing.forEach((animation) => animation.cancel()));
    return now;
  }

  const held = { ...RESIZING, fill: 'forwards' as const };
  const sliding = slide((by) => [0, by], held);
  const closing = frame
    ? resizeBox(
        frame.box,
        [
          { transform: lift(0), clipPath: clip(frame.box, 0) },
          {
            transform: lift(frame.now.top - frame.was.top),
            clipPath: clip(frame.box, frame.was.height - frame.now.height),
          },
        ],
        held,
      )
    : sliding[0];
  const playing = frame ? [closing, ...sliding] : sliding;
  holds.set(root, () => {
    root.style.marginBottom = '';
    playing.forEach((animation) => animation.cancel());
    rebase(root);
  });
  closing.addEventListener('finish', () => release(root));
  return now;
}

function arrange(
  root: HTMLElement,
  state: State,
  direction: number,
  { moving, inner = false }: Options,
) {
  const now = placesOf(root);
  const before = state.places;
  state.places = now;
  if (!before) {
    state.rested = root.offsetHeight;
    state.width = root.offsetWidth;
    return;
  }
  const seen = onScreen(originOf(now.keys()));
  const entering: HTMLElement[] = [];
  const steps: Step[] = [];
  for (const [element, place] of now) {
    const was = before.get(element);
    if (!seen(place, was ?? place)) continue;
    if (was) steps.push({ element, was, now: place });
    else entering.push(element);
  }
  if (!inner) state.rested = resize(root, state.rested);

  for (const [item, place] of before) {
    if (!inner && !now.has(item) && !item.isConnected && seen(place)) {
      leave(root, item, place, aside(-direction || -1));
    }
  }
  moveAll(steps, moving, !inner);
  entering.forEach((item) => enter(item, direction ? aside(direction) : DROP));
  state.width = root.offsetWidth;
}

export function useListMotion<T extends HTMLElement>({
  order = '',
  moving,
  inner = false,
}: Options = {}) {
  const list = useRef<T>(null);
  const state = useRef<State>({
    places: null,
    rested: 0,
    width: 0,
  });
  const options = useRef<Options>({});
  const turn = useRef(order);

  useEffect(() => {
    const root = list.current;
    if (!root || typeof ResizeObserver !== 'function') return;
    // A child that changes on its own state never renders this list: only the observer sees it.
    const watcher = new ResizeObserver(() => {
      if (!state.current.places) return;
      if (root.offsetWidth !== state.current.width) state.current.places = null;
      arrange(root, state.current, 0, options.current);
    });
    watcher.observe(root);
    return () => {
      watcher.disconnect();
      release(root);
    };
  }, []);

  useLayoutEffect(() => {
    const root = list.current;
    const direction =
      order === turn.current ? 0 : order > turn.current ? 1 : -1;
    turn.current = order;
    options.current = { moving, inner };
    if (root && !inner) {
      root.setAttribute(LIST, '');
      states.set(root, state.current);
    }
    if (canAnimate(root))
      arrange(root, state.current, direction, options.current);
    else state.current.places = null;
  });

  return list;
}
