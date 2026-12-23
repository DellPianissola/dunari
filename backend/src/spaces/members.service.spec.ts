import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { Db, Tx } from '../prisma/db';
import { MEMBERSHIP_REFUSALS } from './domain/membership';
import { MembersService, requireOwner } from './members.service';
import type { SpacesService } from './spaces.service';

const OWNER = randomUUID();
const MEMBER = randomUUID();
const GONE = randomUUID();
const SPACE = randomUUID();
const VIEW = { id: SPACE, name: 'Casa', role: 'MEMBER', members: [] };

function fakeTx() {
  return {
    $executeRaw: jest.fn().mockResolvedValue(0),
    spaceMember: {
      findMany: jest.fn().mockResolvedValue([
        { userId: OWNER, role: 'OWNER', leftAt: null },
        { userId: MEMBER, role: 'MEMBER', leftAt: null },
        { userId: GONE, role: 'MEMBER', leftAt: new Date() },
      ]),
    },
  };
}

describe('MembersService', () => {
  let tx: ReturnType<typeof fakeTx>;
  let asUser: jest.Mock;
  let view: jest.Mock;
  let service: MembersService;

  const statements = () =>
    (tx.$executeRaw.mock.calls as [string[], ...unknown[]][]).map(
      ([sql, ...values]) => [sql.join('?'), ...values],
    );
  const LOCK = ['SELECT app_lock_space(?::uuid)', SPACE];

  beforeEach(() => {
    tx = fakeTx();
    asUser = jest.fn((_: string, run: (tx: Tx) => unknown) =>
      run(tx as unknown as Tx),
    );
    view = jest.fn().mockResolvedValue(VIEW);
    service = new MembersService(
      { asUser } as unknown as Db,
      { view } as unknown as SpacesService,
    );
  });

  it('ends a membership as the actor, after locking the space', async () => {
    await service.end(MEMBER, SPACE, MEMBER);
    expect(asUser).toHaveBeenCalledWith(MEMBER, expect.any(Function));
    expect(statements()).toEqual([
      LOCK,
      ['SELECT app_end_membership(?::uuid, ?::uuid)', SPACE, MEMBER],
    ]);
    expect(tx.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      tx.spaceMember.findMany.mock.invocationCallOrder[0],
    );
  });

  it('lets the owner remove a member', async () => {
    await service.end(OWNER, SPACE, MEMBER);
    expect(statements()).toHaveLength(2);
  });

  it.each([
    ['the only owner leaving', OWNER, OWNER, ConflictException, 'last-owner'],
    ['a member removing', MEMBER, OWNER, ForbiddenException, 'not-owner'],
    ['who already left', OWNER, GONE, NotFoundException, 'member-not-found'],
    ['a malformed id', OWNER, 'x', NotFoundException, 'member-not-found'],
  ] as const)(
    'refuses %s and writes nothing',
    async (_, actor, target, exception, refusal) => {
      const ending = service.end(actor, SPACE, target);
      await expect(ending).rejects.toThrow(exception);
      await expect(ending).rejects.toThrow(MEMBERSHIP_REFUSALS[refusal]);
      expect(statements()).toEqual([LOCK]);
    },
  );

  it('hands the ownership over under the lock and answers the space', async () => {
    expect(await service.transferOwnership(OWNER, SPACE, MEMBER)).toBe(VIEW);
    expect(statements()).toEqual([
      LOCK,
      ['SELECT app_transfer_ownership(?::uuid, ?::uuid)', SPACE, MEMBER],
    ]);
    expect(view).toHaveBeenCalledWith(tx, OWNER, SPACE);
  });

  it.each([
    ['by a member', MEMBER, OWNER, ForbiddenException],
    ['to oneself', OWNER, OWNER, ConflictException],
    ['to who left', OWNER, GONE, NotFoundException],
  ] as const)(
    'refuses handing over %s',
    async (_, actor, target, exception) => {
      await expect(
        service.transferOwnership(actor, SPACE, target),
      ).rejects.toThrow(exception);
      expect(statements()).toEqual([LOCK]);
      expect(view).not.toHaveBeenCalled();
    },
  );

  it('lets only the owner through', async () => {
    await expect(
      requireOwner(tx as unknown as Tx, SPACE, OWNER),
    ).resolves.toBeUndefined();
    await expect(
      requireOwner(tx as unknown as Tx, SPACE, MEMBER),
    ).rejects.toThrow(ForbiddenException);
  });
});
