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

const reveal = (hidden: number) => `inset(0 ${Math.max(0, hidden)}px 0 0)`;

export interface Step {
  element: HTMLElement;
  was: Place;
  now: Place;
}

export function moveAll(
  steps: Step[],
  timing: KeyframeAnimationOptions = MOVING,
  stretch = true,
) {
  const offsets = steps.map(({ element }) => offsetOf(element));
  steps.forEach(({ element }) => settle(element, MOVE));
  steps.forEach(({ element, was, now }, index) => {
    const wider = stretch ? now.width - was.width : 0;
    const x = was.left - now.left + offsets[index].x;
    const y = was.top - now.top + offsets[index].y;
    if (x === 0 && y === 0 && wider <= 0) return;
    play(
      element,
      MOVE,
      [
        {
          transform: `translate(${x}px, ${y}px)`,
          ...(wider > 0 && { clipPath: reveal(wider) }),
        },
        { transform: 'none', ...(wider > 0 && { clipPath: reveal(0) }) },
      ],
      timing,
    );
  });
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
