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

export async function nextChangeSeq(tx: Tx, spaceId: string): Promise<number> {
  const [{ seq }] = await tx.$queryRaw<
    { seq: number }[]
  >`SELECT app_next_change_seq(${spaceId}::uuid) AS seq`;
  return seq;
}

export function lockSpace(tx: Tx, spaceId: string): Promise<unknown> {
  return tx.$executeRaw`SELECT app_lock_space(${spaceId}::uuid)`;
}

export async function membersOf(tx: Tx, spaceId: string): Promise<Member[]> {
  const rows = await tx.spaceMember.findMany({
    where: { spaceId },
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
    return this.db.asUser(userId, (tx) => this.views(tx, userId));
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
          include: {
            members: {
              orderBy: { joinedAt: 'asc' },
              include: { user: { select: { name: true } } },
            },
          },
        },
      },
    });
    return memberships.map(({ role, space }) => ({
      id: space.id,
      name: space.name,
      role,
      members: space.members.map((member) => ({
        userId: member.userId,
        name: member.user.name,
        role: member.role,
        active: member.leftAt === null,
      })),
    }));
  }
}
