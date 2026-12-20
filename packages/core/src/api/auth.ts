import type {
  LoginPayload,
  PublicUser,
  RegisterPayload,
  SessionTokens,
} from '@dunari/contracts/auth';
import { coreConfig } from '../runtime';
import { api, setAccessToken } from './client';

export type * from '@dunari/contracts/auth';

export function register(payload: RegisterPayload): Promise<PublicUser> {
  return api('/auth/register', { method: 'POST', body: payload, auth: false });
}

export async function login(
  credentials: Pick<LoginPayload, 'email' | 'password'>,
): Promise<PublicUser> {
  const { session, tokenStorage } = coreConfig();
  const tokens = await api<SessionTokens>('/auth/login', {
    method: 'POST',
    body: { ...credentials, session },
    auth: false,
  });
  setAccessToken(tokens.accessToken);
  if (tokens.refreshToken) await tokenStorage.set(tokens.refreshToken);
  return tokens.user;
}

export async function logout(): Promise<void> {
  const { session, tokenStorage } = coreConfig();
  const stored = session === 'body' ? await tokenStorage.get() : null;
  try {
    await api('/auth/logout', {
      method: 'POST',
      body: stored ? { refreshToken: stored } : {},
      auth: false,
    });
  } finally {
    setAccessToken(null);
    await tokenStorage.clear();
  }
}

export function me(): Promise<PublicUser> {
  return api('/auth/me');
}
