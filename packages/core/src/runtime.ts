export type Notify = (title: string, message: string) => void;

export interface CoreConfig {
  apiUrl: string;
  notify: Notify;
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
