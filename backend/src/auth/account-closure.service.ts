import { Injectable } from '@nestjs/common';
import { PasswordCheckService } from '../credentials/password-check.service';
import { Db } from '../prisma/db';
import { SpaceRemovalService } from '../spaces/space-removal.service';
import { lockAccount } from '../spaces/spaces.service';

@Injectable()
export class AccountClosureService {
  constructor(
    private readonly db: Db,
    private readonly passwords: PasswordCheckService,
    private readonly spaces: SpaceRemovalService,
  ) {}

  async close(userId: string, password: string): Promise<void> {
    await this.passwords.require(userId, password);
    await this.db.asUser(userId, async (tx) => {
      await lockAccount(tx, userId);
      await this.spaces.leaveEverySpace(tx, userId);
      await tx.user.deleteMany({ where: { id: userId } });
    });
  }
}
