interface ClosableServer {
  close(onClosed: () => void): unknown;
  closeAllConnections(): unknown;
}

interface ClosableApp {
  getHttpServer(): ClosableServer;
  close(): Promise<void>;
}

// Not enableShutdownHooks(): it disconnects Prisma before the server stops taking requests.
export async function closeGracefully(
  app: ClosableApp,
  graceMs: number,
): Promise<void> {
  const server = app.getHttpServer();
  let timer: NodeJS.Timeout | undefined;
  const drained = new Promise<boolean>((resolve) => {
    server.close(() => resolve(true));
  });
  const expired = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), graceMs);
  });
  if (!(await Promise.race([drained, expired]))) {
    server.closeAllConnections();
  }
  clearTimeout(timer);
  await app.close();
}

export function closeOnSignals(app: ClosableApp, graceMs: number): void {
  let closing = false;
  const close = () => {
    if (closing) return;
    closing = true;
    void closeGracefully(app, graceMs).finally(() => process.exit(0));
  };
  process.once('SIGTERM', close);
  process.once('SIGINT', close);
}
