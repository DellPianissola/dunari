import { useLayoutEffect, useRef } from 'react';
import { MOTION } from '../theme';
import { canAnimate, play, settle } from './flip';
import { enter, GHOST, leave, move, type Place, placeOf } from './places';

const RESIZE = 'dunari-list-resize';
const RESIZING = { duration: MOTION.duration.slow, easing: MOTION.easeOut };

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

export function useListMotion<T extends HTMLElement>(
  moving?: KeyframeAnimationOptions,
) {
  const list = useRef<T>(null);
  const places = useRef<Map<HTMLElement, Place> | null>(null);
  const height = useRef(0);

  useLayoutEffect(() => {
    const root = list.current;
    if (!canAnimate(root)) {
      places.current = null;
      return;
    }
    const items = (Array.from(root.children) as HTMLElement[]).filter(
      (item) => !item.hasAttribute(GHOST),
    );
    const now = new Map(items.map((item) => [item, placeOf(item)]));
    const before = places.current;
    places.current = now;
    if (!before) {
      height.current = root.offsetHeight;
      return;
    }
    height.current = resize(root, height.current);

    for (const [item, place] of before) {
      if (!now.has(item) && !item.isConnected) leave(root, item, place);
    }
    for (const [item, place] of now) {
      const was = before.get(item);
      if (was) move(item, was, place, moving);
      else enter(item);
    }
  });

  return list;
}
