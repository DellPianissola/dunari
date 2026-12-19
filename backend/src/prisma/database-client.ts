import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { resolveDatabaseUrl } from './database-url';

export function databaseOptions(url = resolveDatabaseUrl()) {
  return { adapter: new PrismaPg({ connectionString: url }) };
}

export function databaseClient(url?: string): PrismaClient {
  return new PrismaClient(databaseOptions(url));
}
