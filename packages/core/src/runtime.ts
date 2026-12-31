import type { SessionMode } from '@dunari/contracts/auth';

export type Notify = (title: string, message: string) => void;

export interface TokenStorage {
  get(): Promise<string | null>;
  set(token: string): Promise<void>;
  clear(): Promise<void>;
}

export interface LocalStore {
  read(key: string): Promise<string | null>;
  write(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
  clear(): Promise<void>;
}

export type Subscribe = (listener: () => void) => () => void;

export interface CoreConfig {
  apiUrl: string;
  notify: Notify;
  session: SessionMode;
  tokenStorage: TokenStorage;
  randomUuid: () => string;
  localStore?: LocalStore;
  preferences?: LocalStore;
  onForeground?: Subscribe;
  onReconnect?: Subscribe;
}

let config: CoreConfig | null = null;

export function configureCore(next: CoreConfig): void {
  config = next;
}

export function onWake(listener: () => void): () => void {
  const { onForeground, onReconnect } = coreConfig();
  const stops = [onForeground?.(listener), onReconnect?.(listener)];
  return () => stops.forEach((stop) => stop?.());
}

export function coreConfig(): CoreConfig {
  if (!config) {
    throw new Error(
      'configureCore() precisa ser chamado no bootstrap do app antes de usar o core.',
    );
  }
  return config;
}

export function createMemoryTokenStorage(): TokenStorage {
  let token: string | null = null;
  return {
    get: async () => token,
    set: async (next) => {
      token = next;
    },
    clear: async () => {
      token = null;
    },
  };
}

export function createMemoryLocalStore(): LocalStore {
  const values = new Map<string, string>();
  return {
    read: async (key) => values.get(key) ?? null,
    write: async (key, value) => {
      values.set(key, value);
    },
    remove: async (key) => {
      values.delete(key);
    },
    clear: async () => values.clear(),
  };
}
