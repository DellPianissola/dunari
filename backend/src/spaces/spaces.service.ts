import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Db, type Tx } from '../prisma/db';
import { DEFAULT_CATEGORIES } from './domain/default-categories';
import type { Member, SpaceRole } from './domain/membership';

export type { SpaceRole };

export interface SpaceMemberView {
  userId: string;
  name: string;
  role: SpaceRole;
  active: boolean;
}

export interface SpaceView {
  id: string;
  name: string;
  role: SpaceRole;
  members: SpaceMemberView[];
}

export const PERSONAL_SPACE = 'Minhas finanças';
export const FORMER_MEMBER = 'Ex-membro';

export async function nextChangeSeq(tx: Tx, spaceId: string): Promise<number> {
  const [{ seq }] = await tx.$queryRaw<
    { seq: number }[]
  >`SELECT app_next_change_seq(${spaceId}::uuid) AS seq`;
  return seq;
}

export function lockSpace(tx: Tx, spaceId: string): Promise<unknown> {
  return tx.$executeRaw`SELECT app_lock_space(${spaceId}::uuid)`;
}

export async function lockAccount(tx: Tx, userId: string): Promise<boolean> {
  const rows = await tx.$queryRaw<
    unknown[]
  >`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
  return rows.length > 0;
}

export async function membersOf(tx: Tx, spaceId: string): Promise<Member[]> {
  const rows = await tx.spaceMember.findMany({
    where: { spaceId },
    orderBy: { joinedAt: 'asc' },
    select: { userId: true, role: true, leftAt: true },
  });
  return rows.map(({ userId, role, leftAt }) => ({
    userId,
    role,
    active: leftAt === null,
  }));
}

@Injectable()
export class SpacesService {
  constructor(private readonly db: Db) {}

  async create(tx: Tx, name: string): Promise<string> {
    const spaceId = randomUUID();
    await tx.$executeRaw`SELECT app_create_space(${spaceId}::uuid, ${name})`;
    const changeSeq = await nextChangeSeq(tx, spaceId);
    await tx.category.createMany({
      data: DEFAULT_CATEGORIES.map((category, position) => ({
        ...category,
        id: randomUUID(),
        spaceId,
        position,
        changeSeq,
      })),
    });
    return spaceId;
  }

  isMember(userId: string, spaceId: string): Promise<boolean> {
    return this.db.asUser(userId, async (tx) => {
      const membership = await tx.spaceMember.findFirst({
        where: { spaceId, userId, leftAt: null },
        select: { userId: true },
      });
      return membership !== null;
    });
  }

  list(userId: string): Promise<SpaceView[]> {
    return this.db.asUser(userId, async (tx) => {
      const spaces = await this.views(tx, userId);
      if (spaces.length > 0 || !(await lockAccount(tx, userId))) return spaces;
      const joinedMeanwhile = await this.views(tx, userId);
      if (joinedMeanwhile.length > 0) return joinedMeanwhile;
      await this.create(tx, PERSONAL_SPACE);
      return this.views(tx, userId);
    });
  }

  async view(tx: Tx, userId: string, spaceId: string): Promise<SpaceView> {
    const [space] = await this.views(tx, userId, spaceId);
    return space;
  }

  private async views(
    tx: Tx,
    userId: string,
    spaceId?: string,
  ): Promise<SpaceView[]> {
    const memberships = await tx.spaceMember.findMany({
      where: { userId, leftAt: null, spaceId },
      orderBy: { joinedAt: 'asc' },
      include: {
        space: {
          include: { members: { orderBy: { joinedAt: 'asc' } } },
        },
      },
    });
    const people = await tx.user.findMany({
      where: {
        id: {
          in: memberships.flatMap(({ space }) =>
            space.members.map((member) => member.userId),
          ),
        },
      },
      select: { id: true, name: true },
    });
    const names = new Map(people.map(({ id, name }) => [id, name]));
    return memberships.map(({ role, space }) => ({
      id: space.id,
      name: space.name,
      role,
      members: space.members.map((member) => ({
        userId: member.userId,
        name: names.get(member.userId) ?? FORMER_MEMBER,
        role: member.role,
        active: member.leftAt === null,
      })),
    }));
  }
}
