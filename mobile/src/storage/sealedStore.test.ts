import { type Cipher, type Files, sealedStore } from './sealedStore';

function memoryFiles(): Files & { raw: Map<string, string> } {
  const raw = new Map<string, string>();
  return {
    raw,
    read: async (name) => raw.get(name) ?? null,
    write: async (name, content) => {
      raw.set(name, content);
    },
    remove: async (name) => {
      raw.delete(name);
    },
    clear: async () => raw.clear(),
  };
}

const cipher = (key: string): Cipher => ({
  seal: async (text) => `${key}:${[...text].reverse().join('')}`,
  open: async (sealed) => {
    if (!sealed.startsWith(`${key}:`)) throw new Error('wrong key');
    return [...sealed.slice(key.length + 1)].reverse().join('');
  },
});

describe('sealedStore', () => {
  it('never puts the plain value on disk and reads it back', async () => {
    const files = memoryFiles();
    const store = sealedStore(files, cipher('k'));
    await store.write('space.one', 'Aluguel');

    expect(files.raw.get('space.one')).not.toContain('Aluguel');
    expect(await store.read('space.one')).toBe('Aluguel');
    expect(await store.read('space.two')).toBeNull();
  });

  it('treats what it cannot open as nothing saved', async () => {
    const files = memoryFiles();
    await sealedStore(files, cipher('old')).write('space.one', 'Aluguel');

    expect(
      await sealedStore(files, cipher('new')).read('space.one'),
    ).toBeNull();
  });

  it('removes one file and leaves the others', async () => {
    const files = memoryFiles();
    const store = sealedStore(files, cipher('k'));
    await store.write('user', 'paul');
    await store.write('space.one', 'x');
    await store.remove('user');

    expect([...files.raw.keys()]).toEqual(['space.one']);
  });

  it('finishes each step before the next one starts', async () => {
    const files = memoryFiles();
    let slow = true;
    const store = sealedStore(files, {
      ...cipher('k'),
      seal: async (text) => {
        if (slow) {
          slow = false;
          await new Promise((resolve) => setTimeout(resolve, 20));
        }
        return cipher('k').seal(text);
      },
    });
    const first = store.write('user', 'paul');
    const second = store.remove('user');
    await Promise.all([first, second]);

    expect(files.raw.has('user')).toBe(false);
  });

  it('keeps going after a step fails', async () => {
    const files = memoryFiles();
    const store = sealedStore(files, {
      ...cipher('k'),
      seal: async () => {
        throw new Error('key');
      },
    });

    await expect(store.write('user', 'paul')).rejects.toThrow('key');
    expect(await store.read('user')).toBeNull();
  });

  it('clears every file', async () => {
    const files = memoryFiles();
    const store = sealedStore(files, cipher('k'));
    await store.write('owner', 'paul');
    await store.write('space.one', 'x');
    await store.clear();

    expect(files.raw.size).toBe(0);
  });
});
