import { randomUUID } from 'node:crypto';
import { ForbiddenException } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import type { PrismaService } from '../prisma/prisma.service';
import { PasswordCheckService, WRONG_PASSWORD } from './password-check.service';

describe('PasswordCheckService', () => {
  const findUnique = jest.fn();
  const check = new PasswordCheckService({
    user: { findUnique },
  } as unknown as PrismaService);

  it('accepts the password of the account', async () => {
    findUnique.mockResolvedValue({ passwordHash: await hash('dunas2026') });
    await expect(
      check.require(randomUUID(), 'dunas2026'),
    ).resolves.toBeUndefined();
  });

  it('refuses another password and an account that is gone', async () => {
    const refusal = new ForbiddenException(WRONG_PASSWORD);
    await expect(check.require(randomUUID(), 'arrakis2027')).rejects.toEqual(
      refusal,
    );
    findUnique.mockResolvedValue(null);
    await expect(check.require(randomUUID(), 'dunas2026')).rejects.toEqual(
      refusal,
    );
  });
});
