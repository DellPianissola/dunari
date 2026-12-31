import * as SecureStore from 'expo-secure-store';
import type { LocalStore } from '@dunari/core/runtime';

const NAME = 'dunari.preferences';

type Values = Record<string, string>;

async function load(): Promise<Values> {
  try {
    return JSON.parse((await SecureStore.getItemAsync(NAME)) ?? '{}') as Values;
  } catch {
    return {};
  }
}

export function createPreferences(): LocalStore {
  let last: Promise<unknown> = Promise.resolve();
  const change = (apply: (values: Values) => void): Promise<void> => {
    const done = last.then(async () => {
      const values = await load();
      apply(values);
      await SecureStore.setItemAsync(NAME, JSON.stringify(values));
    });
    last = done.catch(() => undefined);
    return done;
  };
  return {
    read: async (key) => (await load())[key] ?? null,
    write: (key, value) =>
      change((values) => {
        values[key] = value;
      }),
    remove: (key) =>
      change((values) => {
        delete values[key];
      }),
    clear: () => SecureStore.deleteItemAsync(NAME),
  };
}
