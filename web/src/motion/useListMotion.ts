import { useEffect, useLayoutEffect, useRef } from 'react';
import { SPACING } from '../../../brand/theme';
import { MOTION } from '../theme';
import { canAnimate, play, settle } from './flip';
import { enter, GHOST, leave, move, type Place, placeOf } from './places';

const RESIZE = 'dunari-list-resize';
const RESIZING = { duration: MOTION.duration.slow, easing: MOTION.easeOut };
const STEP = SPACING[7];
const DROP = `translateY(${-SPACING[4]}px)`;
const aside = (direction: number) => `translateX(${direction * STEP}px)`;

interface Options {
  order?: string;
  moving?: KeyframeAnimationOptions;
}

function itemsOf(root: HTMLElement): HTMLElement[] {
  return (Array.from(root.children) as HTMLElement[]).filter(
    (item) => !item.hasAttribute(GHOST),
  );
}

const placesOf = (root: HTMLElement) =>
  new Map(itemsOf(root).map((item) => [item, placeOf(item)]));

function resize(root: HTMLElement, rested: number) {
  const running = root
    .getAnimations()
    .some((animation) => animation.id === RESIZE);
  const was = running ? root.offsetHeight : rested;
  settle(root, RESIZE);
  const now = root.offsetHeight;
  if (was === now) return now;

  play(
    root,
    RESIZE,
    [
      { height: `${was}px`, overflowY: 'clip' },
      { height: `${now}px`, overflowY: 'clip' },
    ],
    RESIZING,
  );
  return now;
}

export function useListMotion<T extends HTMLElement>({
  order = '',
  moving,
}: Options = {}) {
  const list = useRef<T>(null);
  const places = useRef<Map<HTMLElement, Place> | null>(null);
  const height = useRef(0);
  const turn = useRef(order);

  useEffect(() => {
    const root = list.current;
    if (!root || typeof ResizeObserver !== 'function') return;
    const watcher = new ResizeObserver(() => {
      if (!places.current) return;
      places.current = placesOf(root);
      height.current = root.offsetHeight;
    });
    watcher.observe(root);
    return () => watcher.disconnect();
  }, []);

  useLayoutEffect(() => {
    const root = list.current;
    const direction =
      order === turn.current ? 0 : order > turn.current ? 1 : -1;
    turn.current = order;
    if (!canAnimate(root)) {
      places.current = null;
      return;
    }
    const now = placesOf(root);
    const before = places.current;
    places.current = now;
    if (!before) {
      height.current = root.offsetHeight;
      return;
    }
    height.current = resize(root, height.current);

    for (const [item, place] of before) {
      if (!now.has(item) && !item.isConnected) {
        leave(root, item, place, aside(-direction || -1));
      }
    }
    for (const [item, place] of now) {
      const was = before.get(item);
      if (was) move(item, was, place, moving);
      else enter(item, direction ? aside(direction) : DROP);
    }
  });

  return list;
}
