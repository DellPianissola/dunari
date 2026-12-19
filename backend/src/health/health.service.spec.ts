import { HealthService } from './health.service';
import type { PrismaService } from '../prisma/prisma.service';

function build(database: () => Promise<unknown>) {
  const prisma = { $queryRaw: jest.fn(database) } as unknown as PrismaService;
  return new HealthService(prisma);
}

describe('HealthService', () => {
  it('is healthy when the database answers', async () => {
    const service = build(() => Promise.resolve([{ '?column?': 1 }]));
    expect(await service.healthy()).toBe(true);
  });

  it('is unhealthy when the database is down', async () => {
    const service = build(() => Promise.reject(new Error('ECONNREFUSED')));
    expect(await service.healthy()).toBe(false);
  });
});
