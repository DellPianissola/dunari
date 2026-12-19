import type { PrismaClient } from '../src/generated/prisma/client';
import { databaseClient } from '../src/prisma/database-client';

export async function withOwner<T>(
  run: (owner: PrismaClient) => Promise<T>,
): Promise<T> {
  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url)
    throw new Error('MIGRATION_DATABASE_URL não definido (global-setup).');
  const owner = databaseClient(url);
  try {
    return await run(owner);
  } finally {
    await owner.$disconnect();
  }
}
