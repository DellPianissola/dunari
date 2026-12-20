import * as SecureStore from 'expo-secure-store';
import { createLocalStore } from './localStore';

const mockDisk = new Map<string, string>();
const mockVault = new Map<string, string>();
let mockKeys = 0;

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (name: string) => mockVault.get(name) ?? null),
  setItemAsync: jest.fn(async (name: string, value: string) => {
    mockVault.set(name, value);
  }),
}));

jest.mock('expo-crypto', () => {
  const key = (id: string) => ({ id, encoded: async () => id });
  return {
    AESEncryptionKey: {
      generate: async () => key(`key-${(mockKeys += 1)}`),
      import: async (id: string) => key(id),
    },
    AESSealedData: { fromCombined: (combined: string) => combined },
    aesEncryptAsync: async (plain: string, { id }: { id: string }) => ({
      combined: async () => `${id}|${plain}`,
    }),
    aesDecryptAsync: async (sealed: string, { id }: { id: string }) => {
      if (!sealed.startsWith(`${id}|`)) throw new Error('tag');
      return sealed.slice(id.length + 1);
    },
  };
});

jest.mock('expo-file-system', () => {
  class Entry {
    uri: string;
    constructor(parent: string | Entry, name?: string) {
      const base = typeof parent === 'string' ? parent : parent.uri;
      this.uri = name ? `${base}/${name}` : base;
    }
  }
  class File extends Entry {
    get exists() {
      return mockDisk.has(this.uri);
    }
    async text() {
      return mockDisk.get(this.uri) ?? '';
    }
    create() {
      mockDisk.set(this.uri, '');
    }
    write(content: string) {
      mockDisk.set(this.uri, content);
    }
    move(to: File) {
      mockDisk.set(to.uri, mockDisk.get(this.uri) ?? '');
      mockDisk.delete(this.uri);
    }
    delete() {
      mockDisk.delete(this.uri);
    }
  }
  class Directory extends Entry {
    get exists() {
      return [...mockDisk.keys()].some((uri) => uri.startsWith(this.uri));
    }
    create() {
      return undefined;
    }
    delete() {
      for (const uri of [...mockDisk.keys()]) {
        if (uri.startsWith(this.uri)) mockDisk.delete(uri);
      }
    }
  }
  return { File, Directory, Paths: { document: new Directory('doc') } };
});

const onDisk = () => [...mockDisk.entries()];

describe('createLocalStore', () => {
  beforeEach(() => {
    mockDisk.clear();
    mockVault.clear();
    mockKeys = 0;
    jest.clearAllMocks();
  });

  it('reads back what it wrote, accents and all', async () => {
    const store = createLocalStore();
    await store.write('space.one', '{"n":"Salário"}');

    expect(await store.read('space.one')).toBe('{"n":"Salário"}');
    expect(await store.read('space.two')).toBeNull();
  });

  it('leaves one sealed file per key and no draft behind', async () => {
    const store = createLocalStore();
    await store.write('space.one', 'Aluguel');
    await store.write('space.one', 'Aluguel novo');

    expect(onDisk()).toHaveLength(1);
    const [[uri, content]] = onDisk();
    expect(uri).toBe('doc/ledger/space.one');
    expect(content).not.toContain('Aluguel');
  });

  it('makes the key once and finds it again after a restart', async () => {
    const first = createLocalStore();
    await first.write('a', '1');
    await first.write('b', '2');
    expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);

    expect(await createLocalStore().read('a')).toBe('1');
    expect(mockKeys).toBe(1);
  });

  it('reads as nothing what another key sealed', async () => {
    await createLocalStore().write('a', '1');
    mockVault.clear();

    expect(await createLocalStore().read('a')).toBeNull();
  });

  it('tries the key again after the vault fails once', async () => {
    jest
      .mocked(SecureStore.getItemAsync)
      .mockRejectedValueOnce(new Error('vault'));
    const store = createLocalStore();

    await expect(store.write('a', '1')).rejects.toThrow('vault');
    await store.write('a', '1');
    expect(await store.read('a')).toBe('1');
  });

  it('removes one key, then everything', async () => {
    const store = createLocalStore();
    await store.write('a', '1');
    await store.write('b', '2');
    await store.remove('a');
    await store.remove('missing');
    expect(onDisk().map(([uri]) => uri)).toEqual(['doc/ledger/b']);

    await store.clear();
    expect(onDisk()).toEqual([]);
    await store.clear();
  });
});
