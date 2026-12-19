import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';

let started: StartedPostgreSqlContainer | undefined;

export function rememberContainer(container: StartedPostgreSqlContainer): void {
  started = container;
}

export async function stopContainer(): Promise<void> {
  if (started) {
    await started.stop();
    started = undefined;
  }
}
