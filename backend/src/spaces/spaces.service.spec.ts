import { randomUUID } from 'node:crypto';
import type { Db, Tx } from '../prisma/db';
import { DEFAULT_CATEGORIES } from './domain/default-categories';
import {
  FORMER_MEMBER,
  membersOf,
  PERSONAL_SPACE,
  SpacesService,
} from './spaces.service';

const USER = randomUUID();
const SPACE = randomUUID();
const OTHER = randomUUID();

function fakeTx() {
  return {
    $executeRaw: jest.fn().mockResolvedValue(0),
    $queryRaw: jest.fn().mockResolvedValue([{ seq: 1 }]),
    category: { createMany: jest.fn().mockResolvedValue({ count: 10 }) },
    user: { findMany: jest.fn().mockResolvedValue([]) },
    spaceMember: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
}

describe('SpacesService', () => {
  let tx: ReturnType<typeof fakeTx>;
  let asUser: jest.Mock;
  let service: SpacesService;

  beforeEach(() => {
    tx = fakeTx();
    asUser = jest.fn((_: string, run: (tx: Tx) => unknown) =>
      run(tx as unknown as Tx),
    );
    service = new SpacesService({ asUser } as unknown as Db);
  });

  it('creates a space with the default categories in order', async () => {
    const spaceId = await service.create(tx as unknown as Tx, 'Casa');
    const [{ data }] = tx.category.createMany.mock.calls[0] as [
      { data: { name: string; spaceId: string; position: number }[] },
    ];
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(data.map((category) => category.name)).toEqual(
      DEFAULT_CATEGORIES.map((category) => category.name),
    );
    expect(data.map((category) => category.position)).toEqual(
      DEFAULT_CATEGORIES.map((_, position) => position),
    );
    expect(data.every((category) => category.spaceId === spaceId)).toBe(true);
    expect(data).toEqual(
      data.map(() => expect.objectContaining({ changeSeq: 1 }) as object),
    );
  });

  it('counts only an active membership', async () => {
    expect(await service.isMember(USER, SPACE)).toBe(false);
    expect(asUser).toHaveBeenCalledWith(USER, expect.any(Function));
    expect(tx.spaceMember.findFirst).toHaveBeenCalledWith({
      where: { spaceId: SPACE, userId: USER, leftAt: null },
      select: { userId: true },
    });

    tx.spaceMember.findFirst.mockResolvedValue({ userId: USER });
    expect(await service.isMember(USER, SPACE)).toBe(true);
  });

  it('lists the spaces of the user, naming a deleted account as a former member', async () => {
    tx.spaceMember.findMany.mockResolvedValue([
      {
        role: 'OWNER',
        space: {
          id: SPACE,
          name: 'Casa',
          members: [
            {
              userId: USER,
              role: 'OWNER',
              leftAt: null,
            },
            {
              userId: OTHER,
              role: 'MEMBER',
              leftAt: new Date(),
            },
          ],
        },
      },
    ]);
    tx.user.findMany.mockResolvedValue([{ id: USER, name: 'Paul' }]);
    expect(await service.list(USER)).toEqual([
      {
        id: SPACE,
        name: 'Casa',
        role: 'OWNER',
        members: [
          { userId: USER, name: 'Paul', role: 'OWNER', active: true },
          { userId: OTHER, name: FORMER_MEMBER, role: 'MEMBER', active: false },
        ],
      },
    ]);
    const [query] = tx.spaceMember.findMany.mock.calls[0] as [
      { where: object; include: { space: { include: { members: object } } } },
    ];
    expect(query.where).toEqual({ userId: USER, leftAt: null });
    expect(query.include.space.include.members).not.toHaveProperty('where');
  });

  describe('for an account without a space', () => {
    const PERSONAL = {
      role: 'OWNER',
      space: { id: SPACE, name: PERSONAL_SPACE, members: [] },
    };

    it('opens a personal one', async () => {
      tx.spaceMember.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([PERSONAL]);
      expect(await service.list(USER)).toMatchObject([
        { id: SPACE, name: PERSONAL_SPACE },
      ]);
      expect(tx.category.createMany).toHaveBeenCalledTimes(1);
    });

    it('opens none when another request already did', async () => {
      tx.spaceMember.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([PERSONAL]);
      expect(await service.list(USER)).toHaveLength(1);
      expect(tx.category.createMany).not.toHaveBeenCalled();
    });

    it('opens none for an account that is gone', async () => {
      tx.$queryRaw.mockResolvedValue([]);
      expect(await service.list(USER)).toEqual([]);
      expect(tx.category.createMany).not.toHaveBeenCalled();
    });
  });

  it('reads one space of the user inside a running transaction', async () => {
    tx.spaceMember.findMany.mockResolvedValue([
      { role: 'MEMBER', space: { id: SPACE, name: 'Casa', members: [] } },
    ]);
    expect(await service.view(tx as unknown as Tx, USER, SPACE)).toEqual({
      id: SPACE,
      name: 'Casa',
      role: 'MEMBER',
      members: [],
    });
    expect(asUser).not.toHaveBeenCalled();
    expect(tx.spaceMember.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: USER, leftAt: null, spaceId: SPACE },
      }),
    );
  });

  it('reads who is and who was in a space', async () => {
    tx.spaceMember.findMany.mockResolvedValue([
      { userId: USER, role: 'OWNER', leftAt: null },
      { userId: OTHER, role: 'MEMBER', leftAt: new Date() },
    ]);
    expect(await membersOf(tx as unknown as Tx, SPACE)).toEqual([
      { userId: USER, role: 'OWNER', active: true },
      { userId: OTHER, role: 'MEMBER', active: false },
    ]);
  });
});
