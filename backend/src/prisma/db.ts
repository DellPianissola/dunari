import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from './prisma.service';

export type Tx = Prisma.TransactionClient;

export interface TxOptions {
  timeout?: number;
}

export function actAs(tx: Tx, userId: string): Promise<unknown> {
  return tx.$executeRaw`SELECT set_config('app.user_id', ${userId}, true)`;
}

export async function keepOrUndo<T>(
  tx: Tx,
  run: () => Promise<T>,
  keeps: (outcome: T) => boolean,
  failed: (error: unknown) => T,
): Promise<T> {
  await tx.$executeRaw`SAVEPOINT step`;
  const outcome = await run().catch(failed);
  if (!keeps(outcome)) await tx.$executeRaw`ROLLBACK TO SAVEPOINT step`;
  await tx.$executeRaw`RELEASE SAVEPOINT step`;
  return outcome;
}

@Injectable()
export class Db {
  constructor(private readonly prisma: PrismaService) {}

  asUser<T>(
    userId: string,
    run: (tx: Tx) => Promise<T>,
    options: TxOptions = {},
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await actAs(tx, userId);
      return run(tx);
    }, options);
  }
}
