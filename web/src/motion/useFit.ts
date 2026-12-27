import { type RefObject, useLayoutEffect, useRef, useState } from 'react';

export function rowsThatFit(
  height: number,
  rowHeight: number,
  least: number,
): number {
  if (rowHeight <= 0) return least;
  return Math.max(least, Math.floor(height / rowHeight));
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
  least: number,
  total: number,
): Fit<T> {
  const list = useRef<T>(null);
  const [count, setCount] = useState(least);

  useLayoutEffect(() => {
    const node = list.current;
    if (!node) return;
    const measure = () => {
      const row = total > 0 ? node.lastElementChild : null;
      const rowHeight = row instanceof HTMLElement ? naturalHeight(row) : 0;
      node.style.minHeight = `${rowHeight * Math.min(least, total)}px`;
      setCount(rowsThatFit(node.clientHeight, rowHeight, least));
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(node);
    return () => watcher.disconnect();
  }, [least, total]);

  return { list, count, full: total >= count };
}
