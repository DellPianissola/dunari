import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import { hash } from '@node-rs/argon2';
import { Prisma } from '../generated/prisma/client';
import { hashSecret, newSecret } from '../common/secret';
import type { PrismaService } from '../prisma/prisma.service';
import type { SpacesService } from '../spaces/spaces.service';
import type { AccountEmailService } from './account-email.service';
import { AuthService } from './auth.service';
import { formatRefreshToken } from './domain/refresh-token';
import { EMAIL_TAKEN, SESSION_ENDED, WRONG_CREDENTIALS } from './messages';
import { sessionLifetime } from './session-cookie';

jest.mock('@nestjs/jwt', () => ({ JwtService: class {} }));

const PASSWORD = 'dunas2026';
const ACCOUNT = { name: 'Paul', email: 'paul@dunari.test', password: PASSWORD };
const USER = {
  id: randomUUID(),
  name: 'Paul',
  email: ACCOUNT.email,
  emailVerifiedAt: null,
};
const PUBLIC_USER = {
  id: USER.id,
  name: USER.name,
  email: USER.email,
  emailVerified: false,
  canImportSheets: false,
};
const MINUTE = 60_000;

const caught = (error: unknown) => error;

function uniqueViolation() {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

function fakePrisma() {
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(0),
    user: { create: jest.fn().mockResolvedValue(USER) },
  };
  return {
    tx,
    $transaction: jest.fn((run: (client: typeof tx) => unknown) => run(tx)),
    user: { findUnique: jest.fn().mockResolvedValue(null) },
    session: {
      create: jest.fn((args: { data: { id: string } }) =>
        Promise.resolve(args.data),
      ),
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn().mockResolvedValue(null),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };
}

describe('AuthService', () => {
  let prisma: ReturnType<typeof fakePrisma>;
  let spaces: { create: jest.Mock };
  let accountEmail: { sendConfirmation: jest.Mock };
  let service: AuthService;

  const liveSession = (ageMs = MINUTE) => {
    const secret = newSecret();
    const session = {
      id: randomUUID(),
      userId: USER.id,
      refreshHash: hashSecret(secret),
      createdAt: new Date(Date.now() - ageMs),
    };
    prisma.session.findFirst.mockResolvedValue(session);
    prisma.session.findUnique.mockResolvedValue(session);
    return { session, token: formatRefreshToken(session.id, secret) };
  };
  const revocations = () =>
    (
      prisma.session.updateMany.mock.calls as [{ data: { revokedAt?: Date } }][]
    ).filter(([args]) => args.data.revokedAt);

  beforeEach(() => {
    prisma = fakePrisma();
    spaces = { create: jest.fn().mockResolvedValue(randomUUID()) };
    accountEmail = { sendConfirmation: jest.fn().mockResolvedValue(undefined) };
    service = new AuthService(
      prisma as unknown as PrismaService,
      {
        signAsync: jest.fn().mockResolvedValue('access'),
      } as unknown as JwtService,
      spaces as unknown as SpacesService,
      accountEmail as unknown as AccountEmailService,
    );
  });

  describe('register', () => {
    it('creates the account and its personal space in one transaction', async () => {
      const created = await service.register({
        ...ACCOUNT,
        name: '  Paul ',
        email: ' Paul@Dunari.test ',
      });
      expect(created).toEqual(PUBLIC_USER);
      const [{ data }] = prisma.tx.user.create.mock.calls[0] as [
        { data: { name: string; email: string; passwordHash: string } },
      ];
      expect(data).toMatchObject({ name: 'Paul', email: ACCOUNT.email });
      expect(data.passwordHash).toMatch(/^\$argon2id\$/);
      expect(spaces.create).toHaveBeenCalledWith(prisma.tx, expect.any(String));
    });

    it('sends the confirmation link once the account exists', async () => {
      await service.register(ACCOUNT);
      expect(accountEmail.sendConfirmation).toHaveBeenCalledWith(USER);

      accountEmail.sendConfirmation.mockClear();
      prisma.tx.user.create.mockRejectedValue(uniqueViolation());
      await service.register(ACCOUNT).catch(caught);
      expect(accountEmail.sendConfirmation).not.toHaveBeenCalled();
    });

    it.each([
      ['a weak password', { password: 'curta1' }],
      ['a blank name', { name: '   ' }],
      ['a control character in the name', { name: 'Pa\u0000ul' }],
    ])('refuses %s before touching the database', async (_, over) => {
      await expect(service.register({ ...ACCOUNT, ...over })).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('answers the same conflict when the e-mail exists and when it loses the race', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(USER);
      const found = await service.register(ACCOUNT).catch(caught);
      prisma.tx.user.create.mockRejectedValue(uniqueViolation());
      const raced = await service.register(ACCOUNT).catch(caught);

      expect(found).toBeInstanceOf(ConflictException);
      expect(raced).toBeInstanceOf(ConflictException);
      expect((found as ConflictException).message).toBe(EMAIL_TAKEN);
      expect((raced as ConflictException).message).toBe(EMAIL_TAKEN);
    });

    it('lets any other database failure through', async () => {
      const failure = new Error('connection lost');
      prisma.tx.user.create.mockRejectedValue(failure);
      await expect(service.register(ACCOUNT)).rejects.toBe(failure);
    });
  });

  describe('login', () => {
    it('answers the same refusal for an unknown e-mail and a wrong password', async () => {
      const unknown = await service.login(ACCOUNT).catch(caught);
      prisma.user.findUnique.mockResolvedValue({
        ...USER,
        passwordHash: await hash(PASSWORD),
      });
      const wrong = await service
        .login({ ...ACCOUNT, password: 'errada123' })
        .catch(caught);

      expect(unknown).toBeInstanceOf(UnauthorizedException);
      expect((unknown as Error).message).toBe(WRONG_CREDENTIALS);
      expect((wrong as Error).message).toBe(WRONG_CREDENTIALS);
      expect(prisma.session.create).not.toHaveBeenCalled();
    });

    it('opens a session and clears the dead ones of that user', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...USER,
        passwordHash: await hash(PASSWORD),
      });
      const tokens = await service.login(ACCOUNT);
      const [{ data }] = prisma.session.create.mock.calls[0] as [
        { data: { id: string; createdAt: Date; expiresAt: Date } },
      ];

      expect(tokens.user).toEqual(PUBLIC_USER);
      expect(tokens.refreshToken.startsWith(`${data.id}.`)).toBe(true);
      expect(data.expiresAt.getTime() - data.createdAt.getTime()).toBe(
        sessionLifetime().refreshTtlMs,
      );
      expect(prisma.session.deleteMany).toHaveBeenCalledWith({
        where: {
          userId: USER.id,
          OR: [
            { expiresAt: { lte: expect.any(Date) as Date } },
            { revokedAt: { not: null } },
          ],
        },
      });
    });
  });

  describe('refresh', () => {
    const refused = async (token: string | undefined) => {
      const error = await service.refresh(token).catch(caught);
      expect(error).toBeInstanceOf(UnauthorizedException);
      expect((error as Error).message).toBe(SESSION_ENDED);
    };

    it('rotates the secret of a live session', async () => {
      const { session, token } = liveSession();
      const tokens = await service.refresh(token);
      expect(tokens.refreshToken).not.toBe(token);
      expect(tokens.refreshToken.startsWith(`${session.id}.`)).toBe(true);
      expect(prisma.session.updateMany).toHaveBeenCalledTimes(1);
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: {
          id: session.id,
          refreshHash: session.refreshHash,
          revokedAt: null,
        },
        data: {
          refreshHash: expect.any(String) as string,
          expiresAt: expect.any(Date) as Date,
        },
      });
    });

    it('refuses a token that names no live session', async () => {
      await refused(undefined);
      await refused(formatRefreshToken(randomUUID(), newSecret()));
      expect(prisma.session.updateMany).not.toHaveBeenCalled();
    });

    it('revokes the session when the secret is not the current one', async () => {
      const { session } = liveSession();
      await refused(formatRefreshToken(session.id, newSecret()));
      expect(revocations()).toHaveLength(1);
    });

    it('revokes the session when it loses the rotation race', async () => {
      const { session, token } = liveSession();
      prisma.session.updateMany.mockResolvedValueOnce({ count: 0 });
      await refused(token);
      expect(revocations()).toEqual([
        [
          {
            where: { id: session.id, revokedAt: null },
            data: { revokedAt: expect.any(Date) as Date },
          },
        ],
      ]);
    });

    it('never extends a session past its absolute lifetime', async () => {
      const { maxMs } = sessionLifetime();
      const { session, token } = liveSession(maxMs - MINUTE);
      await service.refresh(token);
      const [{ data }] = prisma.session.updateMany.mock.calls[0] as [
        { data: { expiresAt: Date } },
      ];
      expect(data.expiresAt.getTime()).toBe(
        session.createdAt.getTime() + maxMs,
      );
    });

    it('revokes a session that reached its absolute lifetime', async () => {
      const { token } = liveSession(sessionLifetime().maxMs + MINUTE);
      await refused(token);
      expect(revocations()).toHaveLength(1);
    });
  });

  describe('logout', () => {
    it('revokes the session only for the holder of the current secret', async () => {
      const { session, token } = liveSession();
      await service.logout(formatRefreshToken(session.id, newSecret()));
      await service.logout('lixo');
      expect(revocations()).toHaveLength(0);

      await service.logout(token);
      expect(revocations()).toHaveLength(1);
    });
  });
});
