import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { hash, verify } from '@node-rs/argon2';
import { hashSecret, newSecret, secretMatches } from '../common/secret';
import { hasControlCharacter } from '../common/text';
import { Prisma } from '../generated/prisma/client';
import { actAs } from '../prisma/db';
import { PrismaService } from '../prisma/prisma.service';
import { PERSONAL_SPACE, SpacesService } from '../spaces/spaces.service';
import { AccountEmailService } from './account-email.service';
import { normalizeEmail } from './domain/email';
import { passwordViolation } from './domain/password-policy';
import { formatRefreshToken, parseRefreshToken } from './domain/refresh-token';
import { sessionExpiry } from './domain/session-lifetime';
import { canImportSheets } from './domain/sheet-import';
import type { LoginDto, RegisterDto } from './dto';
import {
  EMAIL_TAKEN,
  NAME_INVALID,
  NAME_REQUIRED,
  SESSION_ENDED,
  WRONG_CREDENTIALS,
} from './messages';
import { sessionLifetime } from './session-cookie';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  canImportSheets: boolean;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  emailVerifiedAt: Date | null;
}

const PUBLIC_FIELDS = {
  id: true,
  name: true,
  email: true,
  emailVerifiedAt: true,
} as const;

function publicUser({ id, name, email, emailVerifiedAt }: UserRow): PublicUser {
  return {
    id,
    name,
    email,
    emailVerified: emailVerifiedAt !== null,
    canImportSheets: canImportSheets(email),
  };
}

export interface RefreshedTokens {
  accessToken: string;
  refreshToken: string;
}

export interface SessionTokens extends RefreshedTokens {
  user: PublicUser;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

@Injectable()
export class AuthService {
  private readonly decoyHash = hash(newSecret());

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly spaces: SpacesService,
    private readonly accountEmail: AccountEmailService,
  ) {}

  async register(dto: RegisterDto): Promise<PublicUser> {
    const violation = passwordViolation(dto.password);
    if (violation) throw new BadRequestException(violation);

    const name = dto.name.trim();
    if (!name) throw new BadRequestException(NAME_REQUIRED);
    if (hasControlCharacter(name)) throw new BadRequestException(NAME_INVALID);

    const email = normalizeEmail(dto.email);
    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException(EMAIL_TAKEN);
    }

    const passwordHash = await hash(dto.password);
    const user = await this.prisma
      .$transaction(async (tx) => {
        const user = await tx.user.create({
          data: { name, email, passwordHash },
          select: PUBLIC_FIELDS,
        });
        await actAs(tx, user.id);
        await this.spaces.create(tx, PERSONAL_SPACE);
        return user;
      })
      .catch((error: unknown) => {
        throw isUniqueViolation(error)
          ? new ConflictException(EMAIL_TAKEN)
          : error;
      });
    await this.accountEmail.sendConfirmation(user);
    return publicUser(user);
  }

  async login(dto: LoginDto): Promise<SessionTokens> {
    const user = await this.prisma.user.findUnique({
      where: { email: normalizeEmail(dto.email) },
    });
    const matches = await verify(
      user?.passwordHash ?? (await this.decoyHash),
      dto.password,
    );
    if (!user || !matches) throw new UnauthorizedException(WRONG_CREDENTIALS);

    const now = new Date();
    await this.prisma.session.deleteMany({
      where: {
        userId: user.id,
        OR: [{ expiresAt: { lte: now } }, { revokedAt: { not: null } }],
      },
    });
    const secret = newSecret();
    const session = await this.prisma.session.create({
      data: {
        id: randomUUID(),
        userId: user.id,
        refreshHash: hashSecret(secret),
        createdAt: now,
        expiresAt: sessionExpiry(now, now, sessionLifetime()) ?? now,
      },
    });
    return {
      ...(await this.tokens(user.id, session.id, secret)),
      user: publicUser(user),
    };
  }

  async refresh(token: string | undefined): Promise<RefreshedTokens> {
    const parsed = parseRefreshToken(token);
    const now = new Date();
    const session = parsed
      ? await this.prisma.session.findFirst({
          where: {
            id: parsed.sessionId,
            revokedAt: null,
            expiresAt: { gt: now },
          },
        })
      : null;
    if (!parsed || !session) throw new UnauthorizedException(SESSION_ENDED);

    const expiresAt = sessionExpiry(session.createdAt, now, sessionLifetime());
    if (!expiresAt || !secretMatches(parsed.secret, session.refreshHash)) {
      return this.end(session.id);
    }

    const secret = newSecret();
    const rotated = await this.prisma.session.updateMany({
      where: {
        id: session.id,
        refreshHash: session.refreshHash,
        revokedAt: null,
      },
      data: { refreshHash: hashSecret(secret), expiresAt },
    });
    if (rotated.count === 0) return this.end(session.id);
    return this.tokens(session.userId, session.id, secret);
  }

  private async end(sessionId: string): Promise<never> {
    await this.revoke(sessionId);
    throw new UnauthorizedException(SESSION_ENDED);
  }

  async logout(token: string | undefined): Promise<void> {
    const parsed = parseRefreshToken(token);
    if (!parsed) return;
    const session = await this.prisma.session.findUnique({
      where: { id: parsed.sessionId },
    });
    if (session && secretMatches(parsed.secret, session.refreshHash)) {
      await this.revoke(session.id);
    }
  }

  async me(userId: string): Promise<PublicUser> {
    return publicUser(
      await this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: PUBLIC_FIELDS,
      }),
    );
  }

  private async revoke(sessionId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async tokens(
    userId: string,
    sessionId: string,
    secret: string,
  ): Promise<RefreshedTokens> {
    return {
      accessToken: await this.jwt.signAsync({ sub: userId, sid: sessionId }),
      refreshToken: formatRefreshToken(sessionId, secret),
    };
  }
}
