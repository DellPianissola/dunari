import { Injectable } from '@nestjs/common';
import { PasswordCheckService } from '../credentials/password-check.service';
import { Db, type Tx } from '../prisma/db';
import { exitOf } from './domain/membership';
import { requireOwner } from './members.service';
import { lockSpace, membersOf } from './spaces.service';

@Injectable()
export class SpaceRemovalService {
  constructor(
    private readonly db: Db,
    private readonly passwords: PasswordCheckService,
  ) {}

  async delete(
    userId: string,
    spaceId: string,
    password: string,
  ): Promise<void> {
    await this.passwords.require(userId, password);
    await this.db.asUser(userId, async (tx) => {
      await lockSpace(tx, spaceId);
      await requireOwner(tx, spaceId, userId);
      await deleteSpace(tx, spaceId);
    });
  }

  async leaveEverySpace(tx: Tx, userId: string): Promise<void> {
    for (const spaceId of await activeSpaceIds(tx, userId)) {
      await lockSpace(tx, spaceId);
      const exit = exitOf(await membersOf(tx, spaceId), userId);
      if (exit.kind === 'delete') {
        await deleteSpace(tx, spaceId);
        continue;
      }
      if (exit.heirId) {
        await tx.$executeRaw`SELECT app_transfer_ownership(${spaceId}::uuid, ${exit.heirId}::uuid)`;
      }
      await tx.$executeRaw`SELECT app_end_membership(${spaceId}::uuid, ${userId}::uuid)`;
    }
  }
}

function deleteSpace(tx: Tx, spaceId: string): Promise<unknown> {
  return tx.$executeRaw`SELECT app_delete_space(${spaceId}::uuid)`;
}

async function activeSpaceIds(tx: Tx, userId: string): Promise<string[]> {
  const memberships = await tx.spaceMember.findMany({
    where: { userId, leftAt: null },
    orderBy: { spaceId: 'asc' },
    select: { spaceId: true },
  });
  return memberships.map(({ spaceId }) => spaceId);
}
