import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  GoneException,
  NotFoundException,
} from '@nestjs/common';
import { hashSecret } from '../common/secret';
import type { Db, Tx } from '../prisma/db';
import {
  inviteExpiry,
  normalizeInviteCode,
  REDEEM_REFUSALS,
} from './domain/invite-code';
import { MAX_ACTIVE_MEMBERS } from './domain/membership';
import { InvitesService } from './invites.service';
import type { SpacesService } from './spaces.service';

const OWNER = randomUUID();
const MEMBER = randomUUID();
const SPACE = randomUUID();
const INVITE = randomUUID();
const CODE = 'K7MQ2XHB';
const NOW = new Date('2026-12-21T12:00:00Z');
const VIEW = { id: SPACE, name: 'Casa', role: 'MEMBER', members: [] };

function fakeTx() {
  return {
    $queryRaw: jest
      .fn()
      .mockResolvedValue([{ outcome: 'joined', spaceId: SPACE }]),
    spaceMember: {
      findMany: jest.fn().mockResolvedValue([
        { userId: OWNER, role: 'OWNER', leftAt: null },
        { userId: MEMBER, role: 'MEMBER', leftAt: null },
      ]),
    },
    spaceInvite: {
      create: jest.fn(({ data }: { data: { id: string; expiresAt: Date } }) =>
        Promise.resolve({ id: data.id, expiresAt: data.expiresAt }),
      ),
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

describe('InvitesService', () => {
  let tx: ReturnType<typeof fakeTx>;
  let asUser: jest.Mock;
  let view: jest.Mock;
  let service: InvitesService;

  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
    tx = fakeTx();
    asUser = jest.fn((_: string, run: (tx: Tx) => unknown) =>
      run(tx as unknown as Tx),
    );
    view = jest.fn().mockResolvedValue(VIEW);
    service = new InvitesService(
      { asUser } as unknown as Db,
      { view } as unknown as SpacesService,
    );
  });
  afterEach(() => jest.useRealTimers());

  it('creates an invite and keeps only the hash of the code', async () => {
    const invite = await service.create(OWNER, SPACE);
    const [{ data }] = tx.spaceInvite.create.mock.calls[0] as [
      { data: Record<string, unknown> },
    ];
    expect(normalizeInviteCode(invite.code)).toBe(invite.code);
    expect(invite).toEqual({
      id: data.id,
      code: invite.code,
      expiresAt: inviteExpiry(NOW),
    });
    expect(data).toEqual({
      id: invite.id,
      spaceId: SPACE,
      codeHash: hashSecret(invite.code),
      expiresAt: inviteExpiry(NOW),
    });
    expect(JSON.stringify(data)).not.toContain(invite.code);
  });

  it('lists only the invites still waiting, without the code', async () => {
    await service.listPending(OWNER, SPACE);
    expect(tx.spaceInvite.findMany).toHaveBeenCalledWith({
      where: {
        spaceId: SPACE,
        usedAt: null,
        revokedAt: null,
        expiresAt: { gt: NOW },
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true, expiresAt: true },
    });
  });

  it('revokes an invite of the space that is still waiting', async () => {
    await service.revoke(OWNER, SPACE, INVITE);
    expect(tx.spaceInvite.updateMany).toHaveBeenCalledWith({
      where: { id: INVITE, spaceId: SPACE, usedAt: null, revokedAt: null },
      data: { revokedAt: NOW },
    });
  });

  it('answers 404 for an invite that is not waiting or has a malformed id', async () => {
    tx.spaceInvite.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.revoke(OWNER, SPACE, INVITE)).rejects.toThrow(
      NotFoundException,
    );
    tx.spaceInvite.updateMany.mockClear();
    await expect(service.revoke(OWNER, SPACE, 'x')).rejects.toThrow(
      NotFoundException,
    );
    expect(tx.spaceInvite.updateMany).not.toHaveBeenCalled();
  });

  it('keeps a member who is not the owner away from the invites', async () => {
    await expect(service.create(MEMBER, SPACE)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.listPending(MEMBER, SPACE)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.revoke(MEMBER, SPACE, INVITE)).rejects.toThrow(
      ForbiddenException,
    );
    expect(tx.spaceInvite.create).not.toHaveBeenCalled();
    expect(tx.spaceInvite.findMany).not.toHaveBeenCalled();
    expect(tx.spaceInvite.updateMany).not.toHaveBeenCalled();
  });

  it('redeems by the hash of the normalized code, with the ceiling of members', async () => {
    expect(await service.redeem(MEMBER, ' k7mq-2xhb ')).toBe(VIEW);
    expect(asUser).toHaveBeenCalledWith(MEMBER, expect.any(Function));
    const [, ...values] = tx.$queryRaw.mock.calls[0] as unknown[];
    expect(values).toEqual([hashSecret(CODE), MAX_ACTIVE_MEMBERS]);
    expect(view).toHaveBeenCalledWith(tx, MEMBER, SPACE);
  });

  it('answers 404 for a malformed code without reaching the database', () => {
    expect(() => service.redeem(MEMBER, 'K7MQ2XH0')).toThrow(NotFoundException);
    expect(asUser).not.toHaveBeenCalled();
  });

  it.each([
    ['unknown', NotFoundException],
    ['revoked', GoneException],
    ['used', GoneException],
    ['expired', GoneException],
    ['member', ConflictException],
    ['full', ConflictException],
  ] as const)('refuses a code that is %s', async (outcome, exception) => {
    tx.$queryRaw.mockResolvedValue([{ outcome, spaceId: null }]);
    const redeeming = service.redeem(MEMBER, CODE);
    await expect(redeeming).rejects.toThrow(exception);
    await expect(redeeming).rejects.toThrow(REDEEM_REFUSALS[outcome]);
    expect(view).not.toHaveBeenCalled();
  });
});
