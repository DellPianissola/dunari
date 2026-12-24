import { randomUUID } from 'node:crypto';
import { BadRequestException, Logger } from '@nestjs/common';
import { HOUR_MS } from '../common/duration';
import type { MailMessage } from '../mail/mail-sender';
import type { PrismaService } from '../prisma/prisma.service';
import { AccountEmailService } from './account-email.service';
import { hashSecret } from '../common/secret';
import { LINK_INVALID } from './messages';

const WEB_URL = 'https://dunari.test';
const USER = {
  id: randomUUID(),
  name: 'Paul',
  email: 'paul@dunari.test',
  emailVerifiedAt: null as Date | null,
};
const ENV = {
  WEB_PUBLIC_URL: WEB_URL,
  AUTH_MIN_RESPONSE_MS: '0',
  EMAIL_CONFIRM_TTL_HOURS: '48',
  PASSWORD_RESET_TTL_MINUTES: '60',
};

const caught = (error: unknown) => error;

interface TokenRow {
  userId: string;
  purpose: string;
  tokenHash: string;
  expiresAt: Date;
}

function fakePrisma() {
  const accountToken = {
    deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    create: jest.fn((args: { data: TokenRow }) => args.data),
    findFirst: jest.fn().mockResolvedValue(null),
  };
  const prisma = {
    accountToken,
    user: {
      findUnique: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue(USER),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    session: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
    $transaction: jest.fn((work: unknown): unknown =>
      typeof work === 'function'
        ? (work as (tx: unknown) => unknown)(prisma)
        : Promise.all(work as unknown[]),
    ),
  };
  return prisma;
}

describe('AccountEmailService', () => {
  const before = { ...process.env };
  let prisma: ReturnType<typeof fakePrisma>;
  let sent: MailMessage[];
  let send: jest.Mock;
  let logged: jest.SpyInstance;

  const build = () =>
    new AccountEmailService(prisma as unknown as PrismaService, { send });
  const storedToken = () =>
    (prisma.accountToken.create.mock.calls[0] as [{ data: TokenRow }])[0].data;
  const tokenIn = ({ text }: MailMessage) => /#token=(\S+)/.exec(text)?.[1];
  const liveToken = (purpose: string) =>
    prisma.accountToken.findFirst.mockImplementation(
      (args: { where: { purpose: string } }) =>
        Promise.resolve(
          args.where.purpose === purpose
            ? { id: randomUUID(), userId: USER.id }
            : null,
        ),
    );

  beforeEach(() => {
    Object.assign(process.env, ENV);
    prisma = fakePrisma();
    sent = [];
    send = jest.fn((message: MailMessage) => {
      sent.push(message);
      return Promise.resolve();
    });
    logged = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });
  afterEach(() => {
    process.env = { ...before };
    jest.restoreAllMocks();
  });

  it('refuses to start without the web address the links open', () => {
    delete process.env.WEB_PUBLIC_URL;
    expect(build).toThrow(/WEB_PUBLIC_URL/);
  });

  describe('confirmation', () => {
    it('stores only the hash of the token and sends the link to the web', async () => {
      await build().sendConfirmation(USER);

      const [message] = sent;
      const token = tokenIn(message) ?? '';
      expect(message.to).toBe(USER.email);
      expect(message.text).toContain(`${WEB_URL}/confirmar-email#token=`);
      expect(storedToken()).toMatchObject({
        userId: USER.id,
        purpose: 'EMAIL_CONFIRMATION',
        tokenHash: hashSecret(token),
      });
      expect(JSON.stringify(storedToken())).not.toContain(token);
    });

    it('expires the token after the configured hours and drops the earlier one', async () => {
      const start = Date.now();
      await build().sendConfirmation(USER);

      const lifetime = storedToken().expiresAt.getTime() - start;
      expect(lifetime).toBeGreaterThanOrEqual(48 * HOUR_MS);
      expect(lifetime).toBeLessThan(48 * HOUR_MS + 1000);
      expect(prisma.accountToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: USER.id, purpose: 'EMAIL_CONFIRMATION' },
      });
    });

    it('keeps the name out: anyone can type a link there for someone else to receive', async () => {
      const named = { ...USER, name: 'ganhe em http://golpe.example' };
      await build().sendConfirmation(named);

      expect(sent[0].text).not.toContain('golpe.example');
      expect(sent[0].html).not.toContain('golpe.example');
    });

    it('survives a sender that fails, logging neither address, name nor token', async () => {
      send.mockRejectedValue(
        Object.assign(new Error(`refused ${USER.email}`), { code: 'EAUTH' }),
      );
      await expect(build().sendConfirmation(USER)).resolves.toBeUndefined();

      const lines = JSON.stringify(logged.mock.calls);
      expect(logged).toHaveBeenCalledTimes(1);
      expect(lines).toContain('mail (EAUTH)');
      expect(lines).not.toContain(USER.email);
      expect(lines).not.toContain(USER.name);
    });

    it('answers without waiting for the sender', async () => {
      send.mockReturnValue(new Promise(() => undefined));
      prisma.user.findUnique.mockResolvedValue(USER);
      await expect(build().sendConfirmation(USER)).resolves.toBeUndefined();
      await expect(build().forgotPassword(USER.email)).resolves.toBeUndefined();
      expect(send).toHaveBeenCalledTimes(2);
    });

    it('sends nothing when the token could not be stored, and says why', async () => {
      prisma.$transaction.mockRejectedValueOnce(
        Object.assign(new Error(USER.email), { code: 'P1001' }) as never,
      );
      await expect(build().sendConfirmation(USER)).resolves.toBeUndefined();

      expect(send).not.toHaveBeenCalled();
      expect(JSON.stringify(logged.mock.calls)).toContain('token (P1001)');
      expect(JSON.stringify(logged.mock.calls)).not.toContain(USER.email);
    });

    it('marks the e-mail as confirmed and spends the token', async () => {
      liveToken('EMAIL_CONFIRMATION');
      await build().confirmEmail('token');

      expect(prisma.accountToken.findFirst).toHaveBeenCalledWith({
        where: {
          tokenHash: hashSecret('token'),
          purpose: 'EMAIL_CONFIRMATION',
          expiresAt: { gt: expect.any(Date) as Date },
        },
        select: { id: true, userId: true },
      });
      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: USER.id, emailVerifiedAt: null },
        data: { emailVerifiedAt: expect.any(Date) as Date },
      });
    });

    it.each([
      ['an unknown or expired token', () => undefined],
      ['a password reset token', () => liveToken('PASSWORD_RESET')],
      [
        'a token another request spent first',
        () => {
          liveToken('EMAIL_CONFIRMATION');
          prisma.accountToken.deleteMany.mockResolvedValue({ count: 0 });
        },
      ],
    ])('refuses %s', async (_, arrange) => {
      arrange();
      const refusal = await build().confirmEmail('token').catch(caught);

      expect(refusal).toBeInstanceOf(BadRequestException);
      expect((refusal as Error).message).toBe(LINK_INVALID);
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('sends again only to an account still unconfirmed', async () => {
      prisma.user.findUnique.mockResolvedValue(USER);
      await build().resendConfirmation(' Paul@Dunari.test ');
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: USER.email },
      });
      expect(sent).toHaveLength(1);

      prisma.user.findUnique.mockResolvedValue({
        ...USER,
        emailVerifiedAt: new Date(),
      });
      await build().resendConfirmation(USER.email);
      prisma.user.findUnique.mockResolvedValue(null);
      await build().resendConfirmation(USER.email);
      expect(sent).toHaveLength(1);
    });
  });

  describe('password recovery', () => {
    it('sends the reset link, valid for the configured minutes', async () => {
      prisma.user.findUnique.mockResolvedValue(USER);
      const start = Date.now();
      await build().forgotPassword(USER.email);

      expect(sent[0].text).toContain(`${WEB_URL}/redefinir-senha#token=`);
      expect(sent[0].text).toContain('vale por 1 hora');
      expect(storedToken().purpose).toBe('PASSWORD_RESET');
      expect(storedToken().expiresAt.getTime() - start).toBeGreaterThanOrEqual(
        HOUR_MS,
      );
    });

    it('answers an unknown address the same way, sending nothing', async () => {
      await expect(
        build().forgotPassword('ninguem@dunari.test'),
      ).resolves.toBeUndefined();
      expect(sent).toEqual([]);
      expect(prisma.accountToken.create).not.toHaveBeenCalled();
    });

    it('takes at least the minimum time, whether or not the account exists', async () => {
      process.env.AUTH_MIN_RESPONSE_MS = '60';
      const service = build();
      const elapsed = async (email: string) => {
        const start = performance.now();
        await service.forgotPassword(email);
        return performance.now() - start;
      };

      expect(await elapsed('ninguem@dunari.test')).toBeGreaterThanOrEqual(55);
      prisma.user.findUnique.mockResolvedValue(USER);
      expect(await elapsed(USER.email)).toBeGreaterThanOrEqual(55);
    });

    it('stores the new password hashed and ends every session of the user', async () => {
      liveToken('PASSWORD_RESET');
      await build().resetPassword('token', 'arrakis2027');

      const [{ where, data }] = prisma.user.update.mock.calls[0] as [
        { where: { id: string }; data: { passwordHash: string } },
      ];
      expect(where).toEqual({ id: USER.id });
      expect(data.passwordHash).toMatch(/^\$argon2id\$/);
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: { userId: USER.id, revokedAt: null },
        data: { revokedAt: expect.any(Date) as Date },
      });
    });

    it('refuses a weak password without spending the token', async () => {
      liveToken('PASSWORD_RESET');
      await expect(
        build().resetPassword('token', 'curta1'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.accountToken.findFirst).not.toHaveBeenCalled();
    });

    it('refuses a confirmation token, changing nothing', async () => {
      liveToken('EMAIL_CONFIRMATION');
      const refusal = await build()
        .resetPassword('token', 'arrakis2027')
        .catch(caught);

      expect((refusal as Error).message).toBe(LINK_INVALID);
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(prisma.session.updateMany).not.toHaveBeenCalled();
    });
  });
});
