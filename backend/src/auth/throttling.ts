import { createHash } from 'node:crypto';
import type { ExecutionContext } from '@nestjs/common';
import type { ThrottlerModuleOptions } from '@nestjs/throttler';
import { intEnv } from '../common/env';
import type { AuthedRequest } from './current-user';
import { normalizeEmail } from './domain/email';
import { TOO_MANY_ATTEMPTS } from './messages';

type Tracked = Partial<Pick<AuthedRequest, 'body' | 'user'>>;

function accountOf({ body, user }: Tracked): string | null {
  const { email, password } = (body ?? {}) as Record<string, unknown>;
  if (typeof email === 'string' && email.trim()) return normalizeEmail(email);
  return password !== undefined && user ? user.id : null;
}

export function accountTracker(request: Tracked): string {
  return createHash('sha256')
    .update(accountOf(request) ?? '')
    .digest('hex');
}

export function hasNoAccount(context: ExecutionContext): boolean {
  return accountOf(context.switchToHttp().getRequest<AuthedRequest>()) === null;
}

export function authThrottling(): ThrottlerModuleOptions {
  const ttl = intEnv('AUTH_THROTTLE_TTL_SECONDS', 60) * 1000;
  return {
    errorMessage: TOO_MANY_ATTEMPTS,
    throttlers: [
      { name: 'ip', ttl, limit: intEnv('AUTH_THROTTLE_LIMIT', 10) },
      {
        name: 'account',
        ttl,
        limit: intEnv('AUTH_ACCOUNT_THROTTLE_LIMIT', 5),
        getTracker: accountTracker,
        skipIf: hasNoAccount,
      },
    ],
  };
}
