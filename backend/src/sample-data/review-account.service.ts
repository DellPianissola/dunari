import { Injectable } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import { actAs, type Tx } from '../prisma/db';
import { PrismaService } from '../prisma/prisma.service';
import { SpaceRemovalService } from '../spaces/space-removal.service';
import { PERSONAL_SPACE, SpacesService } from '../spaces/spaces.service';
import type { ReviewCredentials } from './review-config';
import { sampleLedger, writeSampleLedger } from './sample-ledger';

export type ReviewOutcome =
  'closed' | 'created' | 'password-changed' | 'unchanged' | 'email-taken';

const REVIEW_NAME = 'Conta de teste';
const SAMPLE_YEARS = 2;
const TIMEOUT_MS = 30_000;

@Injectable()
export class ReviewAccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly spaces: SpacesService,
    private readonly removal: SpaceRemovalService,
  ) {}

  sync(
    credentials: ReviewCredentials | null,
    now = new Date(),
  ): Promise<ReviewOutcome> {
    return this.prisma.$transaction(
      async (tx) => {
        if (!credentials) {
          await this.closeAllBut(tx, null);
          return 'closed';
        }
        const { email, password } = credentials;
        const existing = await tx.user.findUnique({ where: { email } });
        if (existing && !existing.reviewAccount) return 'email-taken';

        await this.closeAllBut(tx, email);
        if (!existing) {
          await this.create(tx, credentials, now);
          return 'created';
        }
        if (await verify(existing.passwordHash, password)) return 'unchanged';
        await tx.user.update({
          where: { id: existing.id },
          data: { passwordHash: await hash(password) },
        });
        await tx.session.updateMany({
          where: { userId: existing.id, revokedAt: null },
          data: { revokedAt: now },
        });
        return 'password-changed';
      },
      { timeout: TIMEOUT_MS },
    );
  }

  private async create(
    tx: Tx,
    { email, password }: ReviewCredentials,
    now: Date,
  ): Promise<void> {
    const { id } = await tx.user.create({
      data: {
        name: REVIEW_NAME,
        email,
        passwordHash: await hash(password),
        emailVerifiedAt: now,
        reviewAccount: true,
      },
      select: { id: true },
    });
    await actAs(tx, id);
    const spaceId = await this.spaces.create(tx, PERSONAL_SPACE);
    const categories = await tx.category.findMany({
      where: { spaceId },
      select: { id: true, name: true, changeSeq: true },
    });
    const [{ changeSeq }] = categories;
    await writeSampleLedger(
      tx,
      sampleLedger(
        { spaceId, members: [id], categories, changeSeq },
        now,
        SAMPLE_YEARS,
      ),
    );
  }

  private async closeAllBut(tx: Tx, email: string | null): Promise<void> {
    const accounts = await tx.user.findMany({
      where: { reviewAccount: true, ...(email && { email: { not: email } }) },
      select: { id: true },
    });
    for (const { id } of accounts) {
      await actAs(tx, id);
      await this.removal.leaveEverySpace(tx, id);
      await tx.user.delete({ where: { id } });
    }
  }
}
