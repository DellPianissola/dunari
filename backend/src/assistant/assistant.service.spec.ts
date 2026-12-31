import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Db } from '../prisma/db';
import type { PrismaService } from '../prisma/prisma.service';
import { AssistantFailure, type AssistantReply } from './assistant-model';
import { AssistantService } from './assistant.service';
import {
  CONSENT_REQUIRED,
  MEMBERS_MUST_CONSENT,
  STILL_ANSWERING,
  TOO_FAST,
} from './messages';

const NOW = new Date('2026-12-28T12:00:00.000Z');
const MONTH = new Date('2026-12-01T00:00:00.000Z');
const MESSAGES = [{ role: 'user', content: 'Onde gastei mais?' }];
const REPLY: AssistantReply = {
  content: [{ type: 'text', text: 'Em mercado.' }],
  stopReason: 'end_turn',
  tokens: 1200,
};

function setup({
  ready = true,
  pending = [] as string[],
  used = 0,
  allowed = true,
} = {}) {
  const prisma = {
    assistantUsage: {
      findUnique: jest.fn().mockResolvedValue(used ? { tokens: used } : null),
      upsert: jest.fn().mockResolvedValue({}),
    },
  };
  const tx = {
    spaceMember: {
      findMany: jest.fn().mockResolvedValue(
        ['paul', 'chani'].map((userId) => ({
          userId,
          assistantConsentAt: pending.includes(userId) ? null : NOW,
        })),
      ),
    },
    $executeRaw: jest.fn().mockResolvedValue(1),
  };
  const db = {
    asUser: jest.fn((_: string, work: (given: typeof tx) => unknown) =>
      work(tx),
    ),
  };
  const model = { ready, reply: jest.fn().mockResolvedValue(REPLY) };
  const entitlements = { allows: jest.fn().mockResolvedValue(allowed) };
  const service = new AssistantService(
    prisma as unknown as PrismaService,
    db as unknown as Db,
    model,
    entitlements,
  );
  const reply = (messages: unknown = MESSAGES, now = NOW) =>
    service.reply('paul', 'space', messages, jest.fn(), now);
  return { prisma, tx, model, service, reply };
}

describe('AssistantService', () => {
  const previous = { ...process.env };
  beforeAll(() => {
    process.env.ASSISTANT_MONTHLY_TOKENS = '5000';
    process.env.ASSISTANT_CALLS_PER_MINUTE = '3';
  });
  afterAll(() => {
    process.env = previous;
  });

  it('answers and files the tokens under the month', async () => {
    const { prisma, tx, model, reply } = setup();

    expect(await reply()).toBe(REPLY);
    expect(model.reply).toHaveBeenCalledWith(MESSAGES, expect.any(Function));
    expect(tx.spaceMember.findMany).toHaveBeenCalledWith({
      where: { spaceId: 'space', leftAt: null },
      select: { userId: true, assistantConsentAt: true },
    });
    expect(prisma.assistantUsage.upsert).toHaveBeenCalledWith({
      where: { userId_month: { userId: 'paul', month: MONTH } },
      create: { userId: 'paul', month: MONTH, tokens: 1200 },
      update: { tokens: { increment: 1200 } },
    });
  });

  it('sends nothing while the model has no key', async () => {
    const { model, reply } = setup({ ready: false });
    await expect(reply()).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(model.reply).not.toHaveBeenCalled();
  });

  it('sends nothing before the person consents', async () => {
    const { model, reply } = setup({ pending: ['paul', 'chani'] });
    await expect(reply()).rejects.toEqual(
      new ForbiddenException(CONSENT_REQUIRED),
    );
    expect(model.reply).not.toHaveBeenCalled();
  });

  it('sends nothing while someone else in the space has not consented', async () => {
    const { model, reply } = setup({ pending: ['chani'] });
    await expect(reply()).rejects.toEqual(
      new ForbiddenException(MEMBERS_MUST_CONSENT),
    );
    expect(model.reply).not.toHaveBeenCalled();
  });

  it('sends nothing that is not a conversation of the app', async () => {
    const { model, reply } = setup();
    await expect(
      reply([{ role: 'user', content: [{ type: 'image', source: {} }] }]),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(model.reply).not.toHaveBeenCalled();
  });

  it('stops at the monthly cap and says when it comes back', async () => {
    const { model, reply } = setup({ used: 5000 });
    await expect(reply()).rejects.toMatchObject({
      status: 429,
      message: expect.stringContaining('01/01/2027') as string,
    });
    expect(model.reply).not.toHaveBeenCalled();
  });

  it('answers one question at a time for each account', async () => {
    const { model, reply } = setup();
    let finish: (value: AssistantReply) => void = () => undefined;
    model.reply.mockReturnValueOnce(
      new Promise<AssistantReply>((resolve) => {
        finish = resolve;
      }),
    );

    const first = reply();
    await new Promise((resolve) => setImmediate(resolve));
    await expect(reply()).rejects.toEqual(
      new ConflictException(STILL_ANSWERING),
    );
    finish(REPLY);
    await first;

    expect(await reply()).toBe(REPLY);
  });

  it('slows an account that asks too fast', async () => {
    const { reply } = setup();
    await reply();
    await reply();
    await reply();
    await expect(reply()).rejects.toEqual(new HttpException(TOO_FAST, 429));
    expect(await reply(MESSAGES, new Date(NOW.getTime() + 60_000))).toBe(REPLY);
  });

  it('files the tokens a failed call already spent', async () => {
    const { prisma, model, reply } = setup();
    model.reply.mockRejectedValueOnce(
      new AssistantFailure('upstream', 700, 'APIError 529'),
    );

    await expect(reply()).rejects.toBeInstanceOf(BadGatewayException);
    expect(prisma.assistantUsage.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: { tokens: { increment: 700 } } }),
    );
    expect(await reply()).toBe(REPLY);
  });

  it.each([
    ['invalid', BadRequestException],
    ['billing', BadGatewayException],
    ['upstream', BadGatewayException],
  ] as const)('answers a %s failure without its detail', async (kind, type) => {
    const { model, reply } = setup();
    model.reply.mockRejectedValueOnce(
      new AssistantFailure(kind, 0, 'secret detail'),
    );
    const failure = await reply().catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(type);
    expect((failure as Error).message).not.toContain('secret');
  });

  it('reports who still has to consent', async () => {
    const { service } = setup({ pending: ['chani'] });
    expect(await service.status('paul', 'space', NOW)).toEqual({
      allowed: true,
      consented: true,
      waiting: 1,
      requested: false,
      resetsOn: null,
    });
  });

  it('tells an account without the entitlement that the space asked for it', async () => {
    const { service } = setup({ allowed: false, pending: ['paul'] });
    expect(await service.status('paul', 'space', NOW)).toEqual({
      allowed: false,
      consented: false,
      waiting: 0,
      requested: true,
      resetsOn: null,
    });
  });

  it('lets the person take the consent back', async () => {
    const { tx, service } = setup();
    await service.setConsent('paul', 'space', false);
    expect(tx.$executeRaw).toHaveBeenCalledWith(
      ['SELECT app_set_assistant_consent(', '::uuid, ', ')'],
      'space',
      false,
    );
  });
});
