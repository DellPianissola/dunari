import type { LocalStore } from '@dunari/core/runtime';

export interface Files {
  read(name: string): Promise<string | null>;
  write(name: string, content: string): Promise<void>;
  remove(name: string): Promise<void>;
  clear(): Promise<void>;
}

export interface Cipher {
  seal(text: string): Promise<string>;
  open(sealed: string): Promise<string>;
}

export function sealedStore(files: Files, cipher: Cipher): LocalStore {
  let last: Promise<unknown> = Promise.resolve();
  const inOrder = <T>(step: () => Promise<T>): Promise<T> => {
    const done = last.then(step, step);
    last = done.catch(() => undefined);
    return done;
  };

  return {
    read: (key) =>
      inOrder(async () => {
        const sealed = await files.read(key);
        if (sealed === null) return null;
        try {
          return await cipher.open(sealed);
        } catch {
          return null;
        }
      }),
    write: (key, value) =>
      inOrder(async () => files.write(key, await cipher.seal(value))),
    remove: (key) => inOrder(() => files.remove(key)),
    clear: () => inOrder(() => files.clear()),
  };
}
