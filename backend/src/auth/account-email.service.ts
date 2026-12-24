import { setTimeout as sleep } from 'node:timers/promises';
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { HOUR_MS, MINUTE_MS } from '../common/duration';
import { intEnv, requireEnv } from '../common/env';
import { errorCode } from '../common/error-code';
import { hashSecret, newSecret } from '../common/secret';
import type { AccountTokenPurpose } from '../generated/prisma/client';
import { MAIL_SENDER, type MailSender } from '../mail/mail-sender';
import type { Tx } from '../prisma/db';
import { PrismaService } from '../prisma/prisma.service';
import { ACCOUNT_LINKS, accountLink } from './domain/account-links';
import {
  type AccountMessage,
  type AccountMessageInput,
  confirmationMessage,
  passwordResetMessage,
} from './domain/account-messages';
import { normalizeEmail } from './domain/email';
import { passwordViolation } from './domain/password-policy';
import { LINK_INVALID } from './messages';

export interface Recipient {
  id: string;
  email: string;
}

interface Verifiable extends Recipient {
  emailVerifiedAt: Date | null;
}

const MAILS: Record<
  AccountTokenPurpose,
  { path: string; message: (input: AccountMessageInput) => AccountMessage }
> = {
  EMAIL_CONFIRMATION: {
    path: ACCOUNT_LINKS.confirmEmailPath,
    message: confirmationMessage,
  },
  PASSWORD_RESET: {
    path: ACCOUNT_LINKS.resetPasswordPath,
    message: passwordResetMessage,
  },
};

@Injectable()
export class AccountEmailService {
  private readonly logger = new Logger(AccountEmailService.name);
  private readonly webUrl = requireEnv('WEB_PUBLIC_URL');
  private readonly minResponseMs = intEnv('AUTH_MIN_RESPONSE_MS', 500, 0);
  private readonly validForMs: Record<AccountTokenPurpose, number> = {
    EMAIL_CONFIRMATION: intEnv('EMAIL_CONFIRM_TTL_HOURS', 48) * HOUR_MS,
    PASSWORD_RESET: intEnv('PASSWORD_RESET_TTL_MINUTES', 60) * MINUTE_MS,
  };

  constructor(
    private readonly prisma: PrismaService,
    @Inject(MAIL_SENDER) private readonly mail: MailSender,
  ) {}

  sendConfirmation(user: Recipient): Promise<void> {
    return this.issue(user, 'EMAIL_CONFIRMATION');
  }

  resendConfirmation(email: string): Promise<void> {
    return this.request(
      email,
      'EMAIL_CONFIRMATION',
      (user) => user.emailVerifiedAt === null,
    );
  }

  forgotPassword(email: string): Promise<void> {
    return this.request(email, 'PASSWORD_RESET', () => true);
  }

  async confirmEmail(token: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const userId = await this.consume(tx, token, 'EMAIL_CONFIRMATION');
      await tx.user.updateMany({
        where: { id: userId, emailVerifiedAt: null },
        data: { emailVerifiedAt: new Date() },
      });
    });
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const violation = passwordViolation(password);
    if (violation) throw new BadRequestException(violation);

    const passwordHash = await hash(password);
    await this.prisma.$transaction(async (tx) => {
      const userId = await this.consume(tx, token, 'PASSWORD_RESET');
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await tx.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }

  private async request(
    email: string,
    purpose: AccountTokenPurpose,
    wanted: (user: Verifiable) => boolean,
  ): Promise<void> {
    const floor = sleep(this.minResponseMs);
    const user = await this.prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
    });
    if (user && !user.reviewAccount && wanted(user))
      await this.issue(user, purpose);
    await floor;
  }

  private async issue(
    user: Recipient,
    purpose: AccountTokenPurpose,
  ): Promise<void> {
    const secret = newSecret();
    const validForMs = this.validForMs[purpose];
    try {
      await this.prisma.$transaction([
        this.prisma.accountToken.deleteMany({
          where: { userId: user.id, purpose },
        }),
        this.prisma.accountToken.create({
          data: {
            userId: user.id,
            purpose,
            tokenHash: hashSecret(secret),
            expiresAt: new Date(Date.now() + validForMs),
          },
        }),
      ]);
    } catch (error) {
      this.logger.error(
        `Could not store the ${purpose} token (${errorCode(error)}).`,
      );
      return;
    }
    void this.deliver(user, purpose, secret);
  }

  private async deliver(
    user: Recipient,
    purpose: AccountTokenPurpose,
    secret: string,
  ): Promise<void> {
    const { path, message } = MAILS[purpose];
    try {
      await this.mail.send({
        to: user.email,
        ...message({
          webUrl: this.webUrl,
          link: accountLink(this.webUrl, path, secret),
          validForMs: this.validForMs[purpose],
        }),
      });
    } catch (error) {
      this.logger.error(
        `Could not send the ${purpose} mail (${errorCode(error)}).`,
      );
    }
  }

  private async consume(
    tx: Tx,
    token: string,
    purpose: AccountTokenPurpose,
  ): Promise<string> {
    const found = await tx.accountToken.findFirst({
      where: {
        tokenHash: hashSecret(token),
        purpose,
        expiresAt: { gt: new Date() },
      },
      select: { id: true, userId: true },
    });
    const consumed = found
      ? await tx.accountToken.deleteMany({ where: { id: found.id } })
      : { count: 0 };
    if (!found || consumed.count === 0) {
      throw new BadRequestException(LINK_INVALID);
    }
    return found.userId;
  }
}
