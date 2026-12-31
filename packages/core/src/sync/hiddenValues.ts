import {
  startTransition,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { PREFERENCE_READ_TIMEOUT_MS } from '../constants';
import { formatCents, hiddenCents, type Money } from '../lib/money';
import { coreConfig } from '../runtime';

const KEY = 'values-hidden';
const HIDDEN = '1';
const UNREAD = Symbol('unread');

let hidden = false;
let settled = false;
const listeners = new Set<() => void>();

function set(next: boolean): void {
  hidden = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function loadHiddenValues(): Promise<void> {
  let late: ReturnType<typeof setTimeout> | undefined;
  const stored = await Promise.race([
    coreConfig()
      .preferences?.read(KEY)
      .catch(() => UNREAD),
    new Promise<typeof UNREAD>((resolve) => {
      late = setTimeout(() => resolve(UNREAD), PREFERENCE_READ_TIMEOUT_MS);
    }),
  ]);
  clearTimeout(late);
  settled = true;
  set(stored === HIDDEN || stored === UNREAD);
}

export function toggleHiddenValues(): void {
  set(!hidden);
  const { preferences } = coreConfig();
  const saved = hidden
    ? preferences?.write(KEY, HIDDEN)
    : preferences?.remove(KEY);
  void saved?.catch(() => undefined);
}

export function useHiddenValues(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => hidden,
    () => false,
  );
}

export function useHiddenValuesSettled(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => settled,
    () => false,
  );
}

const idle = () => () => undefined;

export function useMoney(late = false): Money {
  const live = useSyncExternalStore(
    late ? idle : subscribe,
    () => hidden,
    () => false,
  );
  const [lagging, setLagging] = useState(hidden);
  useEffect(() => {
    const follow = () => startTransition(() => setLagging(hidden));
    follow();
    return subscribe(follow);
  }, []);
  return (late ? lagging : live) ? hiddenCents : formatCents;
}
