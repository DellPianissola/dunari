import { createHash } from 'node:crypto';
import type { ExecutionContext } from '@nestjs/common';
import type { ThrottlerModuleOptions } from '@nestjs/throttler';
import type { Request } from 'express';
import { intEnv } from '../common/env';
import { normalizeEmail } from './domain/email';
import { TOO_MANY_ATTEMPTS } from './messages';

interface WithBody {
  body?: unknown;
}

function emailOf(request: WithBody): string | null {
  const email = (request.body as { email?: unknown } | undefined)?.email;
  return typeof email === 'string' && email.trim() ? email : null;
}

export function accountTracker(request: WithBody): string {
  return createHash('sha256')
    .update(normalizeEmail(emailOf(request) ?? ''))
    .digest('hex');
}

export function hasNoAccount(context: ExecutionContext): boolean {
  return emailOf(context.switchToHttp().getRequest<Request>()) === null;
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
