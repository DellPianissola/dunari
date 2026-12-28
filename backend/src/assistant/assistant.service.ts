import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { intEnv } from '../common/env';
import { ENTITLEMENTS, type Entitlements } from '../entitlements/entitlements';
import { Db } from '../prisma/db';
import { PrismaService } from '../prisma/prisma.service';
import {
  ASSISTANT_MODEL,
  AssistantFailure,
  type AssistantModel,
  type AssistantReply,
} from './assistant-model';
import { isConversation } from './domain/conversation';
import { Pace } from './domain/pace';
import { nextReset, usageMonth } from './domain/usage';
import {
  ASSISTANT_FAILED,
  ASSISTANT_OFF,
  CONSENT_REQUIRED,
  INVALID_CONVERSATION,
  MEMBERS_MUST_CONSENT,
  monthlyLimitReached,
  STILL_ANSWERING,
  TOO_FAST,
} from './messages';

const DEFAULT_MONTHLY_TOKENS = 1_000_000;
const DEFAULT_CALLS_PER_MINUTE = 30;
const MINUTE_MS = 60_000;

export interface AssistantStatus {
  allowed: boolean;
  consented: boolean;
  waiting: number;
  requested: boolean;
  resetsOn: string | null;
}

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);
  private readonly monthlyTokens = intEnv(
    'ASSISTANT_MONTHLY_TOKENS',
    DEFAULT_MONTHLY_TOKENS,
  );
  private readonly pace = new Pace(
    intEnv('ASSISTANT_CALLS_PER_MINUTE', DEFAULT_CALLS_PER_MINUTE),
    MINUTE_MS,
  );
  private readonly answering = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly db: Db,
    @Inject(ASSISTANT_MODEL) private readonly model: AssistantModel,
    @Inject(ENTITLEMENTS) private readonly entitlements: Entitlements,
  ) {}

  async status(
    userId: string,
    spaceId: string,
    now = new Date(),
  ): Promise<AssistantStatus> {
    const allowed =
      this.model.ready && (await this.entitlements.allows(userId, 'assistant'));
    const { members, pending } = await this.consentIn(userId, spaceId);
    const consented = !pending.includes(userId);
    return {
      allowed,
      consented,
      waiting: pending.filter((id) => id !== userId).length,
      requested: !consented && pending.length < members.length,
      resetsOn: (await this.isOverLimit(userId, now)) ? nextReset(now) : null,
    };
  }

  async setConsent(
    userId: string,
    spaceId: string,
    given: boolean,
  ): Promise<void> {
    await this.db.asUser(
      userId,
      (tx) =>
        tx.$executeRaw`SELECT app_set_assistant_consent(${spaceId}::uuid, ${given})`,
    );
  }

  async reply(
    userId: string,
    spaceId: string,
    messages: unknown,
    onText: (text: string) => void,
    now = new Date(),
  ): Promise<AssistantReply> {
    if (!this.model.ready) throw new ServiceUnavailableException(ASSISTANT_OFF);
    if (!isConversation(messages)) {
      throw new BadRequestException(INVALID_CONVERSATION);
    }
    const { pending } = await this.consentIn(userId, spaceId);
    if (pending.includes(userId))
      throw new ForbiddenException(CONSENT_REQUIRED);
    if (pending.length > 0) throw new ForbiddenException(MEMBERS_MUST_CONSENT);
    if (await this.isOverLimit(userId, now)) {
      throw new HttpException(
        monthlyLimitReached(nextReset(now)),
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (this.answering.has(userId))
      throw new ConflictException(STILL_ANSWERING);
    if (!this.pace.allows(userId, now.getTime())) {
      throw new HttpException(TOO_FAST, HttpStatus.TOO_MANY_REQUESTS);
    }
    this.answering.add(userId);
    try {
      const reply = await this.model.reply(messages, onText);
      await this.record(userId, reply.tokens, now);
      return reply;
    } catch (error) {
      throw await this.failed(userId, error, now);
    } finally {
      this.answering.delete(userId);
    }
  }

  private async failed(
    userId: string,
    error: unknown,
    now: Date,
  ): Promise<HttpException> {
    if (!(error instanceof AssistantFailure)) {
      this.logger.warn('Model call failed outside the model');
      return new BadGatewayException(ASSISTANT_FAILED);
    }
    if (error.tokens > 0) await this.record(userId, error.tokens, now);
    this.logger.warn(`Model call failed: ${error.kind} ${error.detail}`);
    return error.kind === 'invalid'
      ? new BadRequestException(INVALID_CONVERSATION)
      : new BadGatewayException(ASSISTANT_FAILED);
  }

  private async consentIn(
    userId: string,
    spaceId: string,
  ): Promise<{ members: string[]; pending: string[] }> {
    const rows = await this.db.asUser(userId, (tx) =>
      tx.spaceMember.findMany({
        where: { spaceId, leftAt: null },
        select: { userId: true, assistantConsentAt: true },
      }),
    );
    return {
      members: rows.map((member) => member.userId),
      pending: rows
        .filter((member) => member.assistantConsentAt === null)
        .map((member) => member.userId),
    };
  }

  private async isOverLimit(userId: string, now: Date): Promise<boolean> {
    const usage = await this.prisma.assistantUsage.findUnique({
      where: { userId_month: { userId, month: usageMonth(now) } },
      select: { tokens: true },
    });
    return (usage?.tokens ?? 0) >= this.monthlyTokens;
  }

  private async record(
    userId: string,
    tokens: number,
    now: Date,
  ): Promise<void> {
    const month = usageMonth(now);
    await this.prisma.assistantUsage.upsert({
      where: { userId_month: { userId, month } },
      create: { userId, month, tokens },
      update: { tokens: { increment: tokens } },
    });
  }
}
