import type {
  AccountTokenPayload,
  EmailPayload,
  LoginPayload,
  PasswordConfirmationPayload,
  PublicUser,
  RegisterPayload,
  ResetPasswordPayload,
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

export async function deleteAccount(password: string): Promise<void> {
  await api('/auth/me', {
    method: 'DELETE',
    body: { password } satisfies PasswordConfirmationPayload,
  });
  setAccessToken(null);
  await coreConfig().tokenStorage.clear();
}

function post(path: string, body: unknown): Promise<void> {
  return api(path, { method: 'POST', body, auth: false });
}

export function confirmEmail(token: string): Promise<void> {
  return post('/auth/email/confirm', { token } satisfies AccountTokenPayload);
}

export function resendConfirmation(email: string): Promise<void> {
  return post('/auth/email/resend', { email } satisfies EmailPayload);
}

export function forgotPassword(email: string): Promise<void> {
  return post('/auth/password/forgot', { email } satisfies EmailPayload);
}

export function resetPassword(token: string, password: string): Promise<void> {
  return post('/auth/password/reset', {
    token,
    password,
  } satisfies ResetPasswordPayload);
}
