import { coreConfig } from '../runtime';
import {
  confirmEmail,
  forgotPassword,
  login,
  logout,
  me,
  register,
  resendConfirmation,
  resetPassword,
} from './auth';
import { api, setAccessToken } from './client';

type Reply = { status: number; body?: unknown };

interface Call {
  path: string;
  method: string | undefined;
  body: unknown;
  authorization: string | undefined;
}

function serve(route: (path: string) => Reply): Call[] {
  const calls: Call[] = [];
  globalThis.fetch = jest.fn(async (url: string, init: RequestInit) => {
    const path = url.replace(coreConfig().apiUrl, '');
    calls.push({
      path,
      method: init.method,
      body: init.body ? JSON.parse(init.body as string) : undefined,
      authorization: (init.headers as Record<string, string>).Authorization,
    });
    const { status, body } = route(path);
    return {
      ok: status < 400,
      status,
      text: async () => (body === undefined ? '' : JSON.stringify(body)),
    };
  }) as unknown as typeof fetch;
  return calls;
}

const USER = {
  id: 'u1',
  name: 'Paul',
  email: 'paul@dunari.test',
  emailVerified: true,
  canImportSheets: false,
};
const CREDENTIALS = { email: USER.email, password: 'dunas2026' };

describe('auth api', () => {
  beforeEach(async () => {
    setAccessToken(null);
    await coreConfig().tokenStorage.clear();
  });

  it('registers without a session', async () => {
    const calls = serve(() => ({ status: 201, body: USER }));

    await expect(register({ name: 'Paul', ...CREDENTIALS })).resolves.toEqual(
      USER,
    );
    expect(calls).toEqual([
      {
        path: '/auth/register',
        method: 'POST',
        body: { name: 'Paul', ...CREDENTIALS },
        authorization: undefined,
      },
    ]);
  });

  it('logs in, keeps both tokens and uses the access token next', async () => {
    const calls = serve((path) =>
      path === '/auth/login'
        ? {
            status: 200,
            body: {
              accessToken: 'access',
              refreshToken: 'refresh',
              user: USER,
            },
          }
        : { status: 200, body: USER },
    );

    await expect(login(CREDENTIALS)).resolves.toEqual(USER);
    expect(calls[0]).toEqual({
      path: '/auth/login',
      method: 'POST',
      body: { ...CREDENTIALS, session: 'body' },
      authorization: undefined,
    });
    expect(await coreConfig().tokenStorage.get()).toBe('refresh');

    await expect(me()).resolves.toEqual(USER);
    expect(calls[1]).toMatchObject({
      path: '/auth/me',
      authorization: 'Bearer access',
    });
    expect(calls).toHaveLength(2);
  });

  it('surfaces why the login was refused and keeps nothing', async () => {
    serve(() => ({
      status: 401,
      body: { message: 'E-mail ou senha incorretos.' },
    }));

    await expect(login(CREDENTIALS)).rejects.toMatchObject({
      status: 401,
      message: 'E-mail ou senha incorretos.',
    });
    expect(await coreConfig().tokenStorage.get()).toBeNull();
  });

  it('logs out with the stored token and forgets the session', async () => {
    await coreConfig().tokenStorage.set('refresh');
    setAccessToken('access');
    const calls = serve(() => ({ status: 204 }));

    await logout();

    expect(calls).toEqual([
      {
        path: '/auth/logout',
        method: 'POST',
        body: { refreshToken: 'refresh' },
        authorization: undefined,
      },
    ]);
    expect(await coreConfig().tokenStorage.get()).toBeNull();
  });

  it('forgets the session even when the logout does not reach the server', async () => {
    await coreConfig().tokenStorage.set('refresh');
    setAccessToken('access');
    globalThis.fetch = jest.fn(async () => {
      throw new TypeError('network');
    }) as unknown as typeof fetch;

    await expect(logout()).rejects.toMatchObject({ status: 0 });
    expect(await coreConfig().tokenStorage.get()).toBeNull();

    const calls = serve(() => ({ status: 200, body: USER }));
    await expect(api('/auth/me')).rejects.toMatchObject({ status: 401 });
    expect(calls).toEqual([]);
  });

  it.each([
    ['/auth/email/confirm', () => confirmEmail('tok'), { token: 'tok' }],
    [
      '/auth/email/resend',
      () => resendConfirmation(USER.email),
      { email: USER.email },
    ],
    [
      '/auth/password/forgot',
      () => forgotPassword(USER.email),
      { email: USER.email },
    ],
    [
      '/auth/password/reset',
      () => resetPassword('tok', 'dunas2026'),
      { token: 'tok', password: 'dunas2026' },
    ],
  ])('posts to %s without the session', async (path, request, body) => {
    setAccessToken('access');
    const calls = serve(() => ({ status: 204 }));

    await request();
    expect(calls).toEqual([
      { path, method: 'POST', body, authorization: undefined },
    ]);
  });

  it('surfaces why a link was refused', async () => {
    serve(() => ({
      status: 400,
      body: { message: 'Link inválido ou vencido. Peça um novo.' },
    }));

    await expect(confirmEmail('old')).rejects.toMatchObject({
      status: 400,
      message: 'Link inválido ou vencido. Peça um novo.',
    });
  });
});
