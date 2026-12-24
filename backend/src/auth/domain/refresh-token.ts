import { isUuid } from '../../common/uuid';

export interface ParsedRefreshToken {
  sessionId: string;
  secret: string;
}

export function formatRefreshToken(sessionId: string, secret: string): string {
  return `${sessionId}.${secret}`;
}

export function parseRefreshToken(token: unknown): ParsedRefreshToken | null {
  if (typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  const sessionId = token.slice(0, dot);
  const secret = token.slice(dot + 1);
  return dot > 0 && isUuid(sessionId) && secret ? { sessionId, secret } : null;
}
