import { MOTION } from '../theme';
import { offsetOf, play, settle } from './flip';

export interface Place {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const GHOST = 'data-leaving';
const MOVE = 'dunari-place-move';
const ENTER = 'dunari-place-enter';
const SMALL = `scale(${MOTION.scale.press})`;
const MOVING = { duration: MOTION.duration.slow, easing: MOTION.easeOut };
const ENTERING = {
  duration: MOTION.duration.base,
  easing: MOTION.easeOut,
  delay: MOTION.stagger.short,
  fill: 'backwards',
} as const;
export const TRAVELLING = {
  duration: MOTION.duration.spring,
  easing: MOTION.easeInOut,
};
const LEAVING = { duration: MOTION.duration.fast, easing: MOTION.easeOut };

export function placeOf(element: HTMLElement): Place {
  return {
    top: element.offsetTop,
    left: element.offsetLeft,
    width: element.offsetWidth,
    height: element.offsetHeight,
  };
}

export function isMoving(element: HTMLElement) {
  return element.getAnimations().some((animation) => animation.id === MOVE);
}

function sized(width: number): Keyframe {
  return { minWidth: `${width}px`, maxWidth: `${width}px` };
}

function placedWith(element: HTMLElement, width: number): Place {
  Object.assign(element.style, sized(width));
  const place = placeOf(element);
  element.style.removeProperty('min-width');
  element.style.removeProperty('max-width');
  return place;
}

export function move(
  element: HTMLElement,
  was: Place,
  now: Place,
  timing: KeyframeAnimationOptions = MOVING,
) {
  const offset = offsetOf(element);
  settle(element, MOVE);
  const resized = was.width !== now.width;
  const start = resized ? placedWith(element, was.width) : now;
  const x = was.left - start.left + offset.x;
  const y = was.top - start.top + offset.y;
  if (x === 0 && y === 0 && !resized) return;
  play(
    element,
    MOVE,
    [
      {
        transform: `translate(${x}px, ${y}px)`,
        ...(resized && sized(was.width)),
      },
      { transform: 'none', ...(resized && sized(now.width)) },
    ],
    timing,
  );
}

export function enter(element: HTMLElement, from = SMALL) {
  play(
    element,
    ENTER,
    [
      { opacity: 0, transform: from },
      { opacity: 1, transform: 'none' },
    ],
    ENTERING,
  );
}

export function leave(
  root: HTMLElement,
  element: HTMLElement,
  place: Place,
  to = SMALL,
) {
  element.setAttribute(GHOST, '');
  element.setAttribute('aria-hidden', 'true');
  element.inert = true;
  Object.assign(element.style, {
    position: 'absolute',
    top: `${place.top}px`,
    left: `${place.left}px`,
    width: `${place.width}px`,
    height: `${place.height}px`,
    margin: '0',
  });
  root.append(element);
  const gone = () => element.remove();
  const animation = play(
    element,
    MOVE,
    [{ opacity: 1 }, { opacity: 0, transform: to }],
    LEAVING,
  );
  animation.addEventListener('finish', gone);
  animation.addEventListener('cancel', gone);
}
