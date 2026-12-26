import { useLayoutEffect, useRef } from 'react';
import { canAnimate } from './flip';
import { enter, GHOST, leave, moveAll, type Place, placeOf } from './places';

const SLOT = 'data-motion';

interface Slot {
  element: HTMLElement;
  place: Place;
}

export const slot = (name: string) => ({ [SLOT]: name });

function slotsOf(root: HTMLElement): Map<string, Slot> {
  const slots = new Map<string, Slot>();
  for (const element of root.querySelectorAll<HTMLElement>(
    `[${SLOT}]:not([${GHOST}])`,
  )) {
    slots.set(element.getAttribute(SLOT) ?? '', {
      element,
      place: placeOf(element),
    });
  }
  return slots;
}

export function slotMotion() {
  let left = new Map<string, Slot>();
  let span = 0;

  return function useSlotMotion<T extends HTMLElement>() {
    const host = useRef<T>(null);

    useLayoutEffect(() => {
      const root = host.current;
      if (!canAnimate(root)) return;
      const before = left;
      const now = slotsOf(root);
      if (span === root.offsetWidth) {
        for (const [key, was] of before) {
          if (!now.has(key) && !was.element.isConnected) {
            leave(root, was.element, was.place);
          }
        }
        for (const [key, { element, place }] of now) {
          const was = before.get(key);
          if (!was) enter(element);
          else if (was.element !== element) {
            moveAll([{ element, was: was.place, now: place }]);
          }
        }
      }
      return () => {
        left = slotsOf(root);
        span = root.offsetWidth;
      };
    }, []);

    return host;
  };
}
