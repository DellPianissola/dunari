import { type ReactNode, useState, useSyncExternalStore } from 'react';

interface Target<T> {
  opened: boolean;
  item: T | null;
  turn: number;
}

export interface EntryTarget<T> {
  open(item?: T | null): void;
  close(): void;
  read(): Target<T>;
  subscribe(listener: () => void): () => void;
}

function createTarget<T>(): EntryTarget<T> {
  let target: Target<T> = { opened: false, item: null, turn: 0 };
  const listeners = new Set<() => void>();
  const change = (next: Target<T>) => {
    target = next;
    listeners.forEach((listener) => listener());
  };
  return {
    open: (item = null) =>
      change({ opened: true, item, turn: target.turn + 1 }),
    close: () => change({ ...target, opened: false }),
    read: () => target,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useEntryTarget<T>(): EntryTarget<T> {
  const [target] = useState(createTarget<T>);
  return target;
}

export function Targeted<T>({
  target,
  children,
}: {
  target: EntryTarget<T>;
  children(shown: Target<T>): ReactNode;
}) {
  return children(useSyncExternalStore(target.subscribe, target.read));
}
