import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  GoneException,
  type HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hashSecret } from '../common/secret';
import { isUuid } from '../common/uuid';
import { Db } from '../prisma/db';
import {
  inviteExpiry,
  newInviteCode,
  normalizeInviteCode,
  REDEEM_REFUSALS,
  type RedeemOutcome,
  type RedeemRefusal,
} from './domain/invite-code';
import { MAX_ACTIVE_MEMBERS } from './domain/membership';
import { requireOwner } from './members.service';
import { SpacesService, type SpaceView } from './spaces.service';

export interface InviteView {
  id: string;
  expiresAt: Date;
}

export interface CreatedInvite extends InviteView {
  code: string;
}

const EXCEPTIONS: Record<
  RedeemRefusal,
  new (message: string) => HttpException
> = {
  unknown: NotFoundException,
  revoked: GoneException,
  used: GoneException,
  expired: GoneException,
  member: ConflictException,
  full: ConflictException,
};

function refused(refusal: RedeemRefusal): HttpException {
  return new EXCEPTIONS[refusal](REDEEM_REFUSALS[refusal]);
}

@Injectable()
export class InvitesService {
  constructor(
    private readonly db: Db,
    private readonly spaces: SpacesService,
  ) {}

  create(userId: string, spaceId: string): Promise<CreatedInvite> {
    return this.db.asUser(userId, async (tx) => {
      await requireOwner(tx, spaceId, userId);
      const code = newInviteCode();
      const invite = await tx.spaceInvite.create({
        data: {
          id: randomUUID(),
          spaceId,
          codeHash: hashSecret(code),
          expiresAt: inviteExpiry(new Date()),
        },
        select: { id: true, expiresAt: true },
      });
      return { ...invite, code };
    });
  }

  listPending(userId: string, spaceId: string): Promise<InviteView[]> {
    return this.db.asUser(userId, async (tx) => {
      await requireOwner(tx, spaceId, userId);
      return tx.spaceInvite.findMany({
        where: {
          spaceId,
          usedAt: null,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: 'asc' },
        select: { id: true, expiresAt: true },
      });
    });
  }

  revoke(userId: string, spaceId: string, inviteId: string): Promise<void> {
    return this.db.asUser(userId, async (tx) => {
      await requireOwner(tx, spaceId, userId);
      const revoked = isUuid(inviteId)
        ? await tx.spaceInvite.updateMany({
            where: { id: inviteId, spaceId, usedAt: null, revokedAt: null },
            data: { revokedAt: new Date() },
          })
        : { count: 0 };
      if (revoked.count === 0) throw refused('unknown');
    });
  }

  redeem(userId: string, input: string): Promise<SpaceView> {
    const code = normalizeInviteCode(input);
    if (!code) throw refused('unknown');
    return this.db.asUser(userId, async (tx) => {
      const [{ outcome, spaceId }] = await tx.$queryRaw<
        { outcome: RedeemOutcome; spaceId: string }[]
      >`SELECT outcome, joined_space AS "spaceId" FROM app_redeem_invite(${hashSecret(code)}, ${MAX_ACTIVE_MEMBERS}::int)`;
      if (outcome !== 'joined') throw refused(outcome);
      return this.spaces.view(tx, userId, spaceId);
    });
  }
}
