import {
  ConflictException,
  ForbiddenException,
  type HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUuid } from '../common/uuid';
import { Db, type Tx } from '../prisma/db';
import {
  departureRefusal,
  MEMBERSHIP_REFUSALS,
  type MembershipRefusal,
  ownerRefusal,
  transferRefusal,
} from './domain/membership';
import {
  lockSpace,
  membersOf,
  SpacesService,
  type SpaceView,
} from './spaces.service';

const EXCEPTIONS: Record<
  MembershipRefusal,
  new (message: string) => HttpException
> = {
  'not-owner': ForbiddenException,
  'member-not-found': NotFoundException,
  'last-owner': ConflictException,
  'already-owner': ConflictException,
};

function allow(refusal: MembershipRefusal | null): void {
  if (refusal) throw new EXCEPTIONS[refusal](MEMBERSHIP_REFUSALS[refusal]);
}

export async function requireOwner(
  tx: Tx,
  spaceId: string,
  userId: string,
): Promise<void> {
  allow(ownerRefusal(await membersOf(tx, spaceId), userId));
}

@Injectable()
export class MembersService {
  constructor(
    private readonly db: Db,
    private readonly spaces: SpacesService,
  ) {}

  end(actorId: string, spaceId: string, targetId: string): Promise<void> {
    return this.db.asUser(actorId, async (tx) => {
      await lockSpace(tx, spaceId);
      const members = await membersOf(tx, spaceId);
      allow(
        isUuid(targetId)
          ? departureRefusal(members, actorId, targetId)
          : 'member-not-found',
      );
      await tx.$executeRaw`SELECT app_end_membership(${spaceId}::uuid, ${targetId}::uuid)`;
    });
  }

  transferOwnership(
    actorId: string,
    spaceId: string,
    targetId: string,
  ): Promise<SpaceView> {
    return this.db.asUser(actorId, async (tx) => {
      await lockSpace(tx, spaceId);
      allow(transferRefusal(await membersOf(tx, spaceId), actorId, targetId));
      await tx.$executeRaw`SELECT app_transfer_ownership(${spaceId}::uuid, ${targetId}::uuid)`;
      return this.spaces.view(tx, actorId, spaceId);
    });
  }
}
