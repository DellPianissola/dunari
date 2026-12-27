import { type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { MOTION } from '../theme';
import { canAnimate, play, settle } from './flip';

const RESIZE = 'resize';
const BOX = '[role="dialog"]';
const TIMING = { duration: MOTION.duration.base, easing: MOTION.easeOut };

interface Scope {
  list: HTMLElement;
  box: HTMLElement;
}

interface Before {
  top: number;
  height: number;
  rows: Map<Element, number>;
}

function scopeOf(anchor: HTMLElement | null): Scope | null {
  const list = anchor?.parentElement;
  if (!list) return null;
  return { list, box: list.closest<HTMLElement>(BOX) ?? list };
}

const isElement = (node: Element): node is HTMLElement =>
  node instanceof HTMLElement;

function after(element: HTMLElement, box: HTMLElement): HTMLElement[] {
  const found: HTMLElement[] = [];
  for (
    let node: HTMLElement | null = element;
    node && node !== box;
    node = node.parentElement
  ) {
    for (let next = node.nextElementSibling; next;) {
      if (isElement(next)) found.push(next);
      next = next.nextElementSibling;
    }
  }
  return found;
}

const rowsOf = ({ list, box }: Scope): HTMLElement[] => [
  ...[...list.children].filter(isElement),
  ...after(list, box),
];

const clip = (box: HTMLElement, hidden: number) =>
  `inset(0 0 ${hidden}px 0 round ${getComputedStyle(box).borderRadius || '0px'})`;

const lift = (pixels: number) => `translateY(${pixels}px)`;

function unfold(scope: Scope, was: Before) {
  const { box } = scope;
  const rows = rowsOf(scope);
  [box, ...rows].forEach((element) => settle(element, RESIZE));
  const { top, height } = box.getBoundingClientRect();
  const grown = height - was.height;
  if (Math.abs(grown) < 1) return;

  play(
    box,
    RESIZE,
    [
      { transform: lift(was.top - top), clipPath: clip(box, grown) },
      { transform: lift(0), clipPath: clip(box, 0) },
    ],
    TIMING,
  );
  for (const row of rows) {
    const from = was.rows.get(row);
    const now = row.getBoundingClientRect().top - top;
    if (from === undefined) {
      play(row, RESIZE, [{ opacity: 0 }, { opacity: 1 }], TIMING);
    } else if (Math.abs(from - now) >= 1) {
      play(
        row,
        RESIZE,
        [{ transform: lift(from - now) }, { transform: lift(0) }],
        TIMING,
      );
    }
  }
}

function fold({ box, list }: Scope, row: HTMLElement, done: () => void) {
  const below = after(row, box);
  const gone = below[0]
    ? below[0].getBoundingClientRect().top - row.getBoundingClientRect().top
    : row.getBoundingClientRect().height;
  if (!canAnimate(box) || gone < 1) return done();

  const centred =
    box !== list &&
    getComputedStyle(box.parentElement ?? box).alignItems === 'center';
  const timing = { ...TIMING, fill: 'forwards' as const };
  const closing = play(
    box,
    RESIZE,
    [
      { transform: lift(0), clipPath: clip(box, 0) },
      { transform: lift(centred ? gone / 2 : 0), clipPath: clip(box, gone) },
    ],
    timing,
  );
  play(row, RESIZE, [{ opacity: 1 }, { opacity: 0 }], timing);
  for (const mover of below) {
    play(
      mover,
      RESIZE,
      [{ transform: lift(0) }, { transform: lift(-gone) }],
      timing,
    );
  }
  closing.addEventListener('finish', done);
}

export function useResizeMotion<
  A extends HTMLElement,
  R extends HTMLElement = HTMLElement,
>(
  open: boolean,
): {
  anchor: RefObject<A | null>;
  row: RefObject<R | null>;
  shown: boolean;
  remember(): void;
} {
  const anchor = useRef<A>(null);
  const row = useRef<R>(null);
  const before = useRef<Before | null>(null);
  const [was, setWas] = useState(open);
  const [held, setHeld] = useState(false);
  if (was !== open) {
    setWas(open);
    setHeld(was && !open);
  }

  function remember() {
    const scope = scopeOf(anchor.current);
    if (!scope || !canAnimate(scope.box)) return;
    const { top, height } = scope.box.getBoundingClientRect();
    before.current = {
      top,
      height,
      rows: new Map(
        rowsOf(scope).map((item) => [
          item,
          item.getBoundingClientRect().top - top,
        ]),
      ),
    };
  }

  useLayoutEffect(() => {
    const remembered = before.current;
    const scope = scopeOf(anchor.current);
    before.current = null;
    if (!scope) return;
    if (open && remembered) unfold(scope, remembered);
    if (!open && row.current) fold(scope, row.current, () => setHeld(false));
  }, [open]);

  useLayoutEffect(() => {
    const scope = scopeOf(anchor.current);
    if (held || open || !scope || !canAnimate(scope.box)) return;
    [scope.box, ...rowsOf(scope)].forEach((element) => settle(element, RESIZE));
  }, [held, open]);

  return { anchor, row, shown: open || held, remember };
}
