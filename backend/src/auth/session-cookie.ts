import type { CookieOptions, Request, Response } from 'express';
import { DAY_MS } from '../common/duration';
import { intEnv } from '../common/env';
import type { SessionLifetime } from './domain/session-lifetime';

export const REFRESH_COOKIE = 'dunari_refresh';

export function refreshTtlMs(): number {
  return intEnv('REFRESH_TTL_DAYS', 30) * DAY_MS;
}

export function sessionLifetime(): SessionLifetime {
  return {
    refreshTtlMs: refreshTtlMs(),
    maxMs: intEnv('SESSION_MAX_DAYS', 90) * DAY_MS,
  };
}

function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: process.env.SESSION_COOKIE_PATH || '/api/auth',
  };
}

export function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE, token, {
    ...cookieOptions(),
    maxAge: refreshTtlMs(),
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, cookieOptions());
}

export function refreshCookieOf(req: Request): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[REFRESH_COOKIE];
  return typeof value === 'string' ? value : undefined;
}
