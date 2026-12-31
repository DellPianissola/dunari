import { useSyncExternalStore } from 'react';
import { formatCents, hiddenCents, type Money } from '../lib/money';
import { coreConfig } from '../runtime';

const KEY = 'values-hidden';
const HIDDEN = '1';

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
  const stored = await coreConfig()
    .preferences?.read(KEY)
    .catch(() => null);
  settled = true;
  set(stored === HIDDEN);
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

export function useMoney(): Money {
  return useHiddenValues() ? hiddenCents : formatCents;
}
