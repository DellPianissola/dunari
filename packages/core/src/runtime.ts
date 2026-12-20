import type { SessionMode } from '@dunari/contracts/auth';

export type Notify = (title: string, message: string) => void;

export interface TokenStorage {
  get(): Promise<string | null>;
  set(token: string): Promise<void>;
  clear(): Promise<void>;
}

export type Subscribe = (listener: () => void) => () => void;

export interface CoreConfig {
  apiUrl: string;
  notify: Notify;
  session: SessionMode;
  tokenStorage: TokenStorage;
  randomUuid: () => string;
  onForeground?: Subscribe;
  onReconnect?: Subscribe;
}

let config: CoreConfig | null = null;

export function configureCore(next: CoreConfig): void {
  config = next;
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
