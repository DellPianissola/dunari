import { type RefObject, useLayoutEffect, useRef, useState } from 'react';

const FEWEST_ROWS = 1;

export function rowsThatFit(
  height: number,
  rowHeight: number,
  unmeasured: number,
): number {
  if (rowHeight <= 0 || height <= 0) return unmeasured;
  return Math.max(FEWEST_ROWS, Math.floor(height / rowHeight));
}

function naturalHeight(row: HTMLElement): number {
  const content = row.firstElementChild;
  const border = row.offsetHeight - row.clientHeight;
  return content instanceof HTMLElement
    ? content.offsetHeight + border
    : row.offsetHeight;
}

export interface Fit<T extends HTMLElement> {
  list: RefObject<T | null>;
  count: number;
  full: boolean;
}

export function useFit<T extends HTMLElement>(
  stacked: number,
  total: number,
): Fit<T> {
  const list = useRef<T>(null);
  const [count, setCount] = useState(stacked);

  useLayoutEffect(() => {
    const node = list.current;
    if (!node) return;
    const measure = () => {
      const row = total > 0 ? node.lastElementChild : null;
      const rowHeight = row instanceof HTMLElement ? naturalHeight(row) : 0;
      // min-height comes from these two in app.css (.dunari-rows[data-fit])
      node.style.setProperty('--fit-row', `${rowHeight}px`);
      node.style.setProperty('--fit-stacked', String(Math.min(stacked, total)));
      setCount(rowsThatFit(node.clientHeight, rowHeight, stacked));
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(node);
    return () => watcher.disconnect();
  }, [stacked, total]);

  return { list, count, full: total >= count };
}
