import type { LocalStore } from './runtime';

const VERSION = 1;

export async function readRecord<T>(
  local: LocalStore | undefined,
  key: string,
): Promise<T | null> {
  try {
    const raw = await local?.read(key);
    if (!raw) return null;
    const stored = JSON.parse(raw) as { version: number; value: T };
    return stored.version === VERSION ? stored.value : null;
  } catch {
    return null;
  }
}

export function writeRecord(
  local: LocalStore,
  key: string,
  value: unknown,
): Promise<void> {
  return local.write(key, JSON.stringify({ version: VERSION, value }));
}
