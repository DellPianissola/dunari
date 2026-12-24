import { REQUEST_TIMEOUT_MS } from '../constants';
import { configureCore, type CoreConfig, coreConfig } from '../runtime';
import {
  api,
  ApiError,
  errorMessage,
  listenSessionLost,
  setAccessToken,
} from './client';

type Reply = { status: number; body?: unknown };

function serve(route: (url: string, init: RequestInit) => Reply): jest.Mock {
  const mock = jest.fn(async (url: string, init: RequestInit) => {
    const { status, body } = route(url, init);
    return {
      ok: status < 400,
      status,
      text: async () => (body === undefined ? '' : JSON.stringify(body)),
    };
  });
  globalThis.fetch = mock as unknown as typeof fetch;
  return mock;
}

const authOf = (init: RequestInit) =>
  (init.headers as Record<string, string>).Authorization;

const callsTo = (mock: jest.Mock, path: string): RequestInit[] =>
  mock.mock.calls
    .filter(([url]) => (url as string).endsWith(path))
    .map(([, init]) => init as RequestInit);

const REFRESH = '/auth/refresh';
const REFRESHED = {
  status: 200,
  body: { accessToken: 'fresh', refreshToken: 'refresh-2' },
};
const REFUSED = { status: 401, body: { message: 'Sessão encerrada.' } };

describe('api client', () => {
  beforeEach(async () => {
    setAccessToken('stale');
    listenSessionLost(null);
    await coreConfig().tokenStorage.set('refresh-1');
  });

  it('renews once for many requests that expire together', async () => {
    const fetchMock = serve((url, init) => {
      if (url.endsWith(REFRESH)) return REFRESHED;
      return authOf(init) === 'Bearer fresh'
        ? { status: 200, body: { ok: true } }
        : REFUSED;
    });

    const results = await Promise.all([api('/a'), api('/b'), api('/c')]);

    expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    expect(callsTo(fetchMock, REFRESH)).toHaveLength(1);
    expect(await coreConfig().tokenStorage.get()).toBe('refresh-2');
  });

  it('reports the session as lost only when the renewal is refused', async () => {
    const lost = jest.fn();
    listenSessionLost(lost);
    const fetchMock = serve(() => REFUSED);

    await expect(api('/a')).rejects.toMatchObject({ status: 401 });
    expect(lost).toHaveBeenCalledTimes(1);
    expect(callsTo(fetchMock, REFRESH)).toHaveLength(1);
    expect(callsTo(fetchMock, '/a')).toHaveLength(1);
  });

  it('renews before the first request when there is no access token', async () => {
    setAccessToken(null);
    const fetchMock = serve((url) =>
      url.endsWith(REFRESH) ? REFRESHED : { status: 200, body: { ok: true } },
    );

    await expect(api('/a')).resolves.toEqual({ ok: true });
    expect(callsTo(fetchMock, REFRESH)).toHaveLength(1);
    expect(callsTo(fetchMock, REFRESH)[0].body).toBe(
      JSON.stringify({ refreshToken: 'refresh-1' }),
    );
    expect(callsTo(fetchMock, '/a').map(authOf)).toEqual(['Bearer fresh']);
  });

  it('ends the session once, without a second renewal, when the first is refused', async () => {
    setAccessToken(null);
    const lost = jest.fn();
    listenSessionLost(lost);
    const fetchMock = serve(() => REFUSED);

    const results = await Promise.allSettled([api('/a'), api('/b')]);

    expect(results.map((result) => result.status)).toEqual([
      'rejected',
      'rejected',
    ]);
    expect(callsTo(fetchMock, REFRESH)).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(lost).toHaveBeenCalledTimes(1);
  });

  it('ends the session without a request when there is no refresh token', async () => {
    setAccessToken(null);
    await coreConfig().tokenStorage.clear();
    const lost = jest.fn();
    listenSessionLost(lost);
    const fetchMock = serve(() => REFRESHED);

    await expect(api('/a')).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(lost).toHaveBeenCalledTimes(1);
  });

  it('ends the session when the renewed token is refused too', async () => {
    const lost = jest.fn();
    listenSessionLost(lost);
    const fetchMock = serve((url) =>
      url.endsWith(REFRESH) ? REFRESHED : REFUSED,
    );

    await expect(api('/a')).rejects.toMatchObject({ status: 401 });
    expect(callsTo(fetchMock, REFRESH)).toHaveLength(1);
    expect(lost).toHaveBeenCalledTimes(1);
  });

  describe('with the session in a cookie', () => {
    let body: CoreConfig;

    beforeEach(() => {
      body = coreConfig();
      configureCore({ ...body, session: 'cookie' });
    });

    afterEach(() => configureCore(body));

    it('renews with the cookie and an empty body', async () => {
      setAccessToken(null);
      const fetchMock = serve((url) =>
        url.endsWith(REFRESH)
          ? { status: 200, body: { accessToken: 'fresh' } }
          : { status: 200, body: { ok: true } },
      );

      await expect(api('/a')).resolves.toEqual({ ok: true });
      const [refresh] = callsTo(fetchMock, REFRESH);
      expect(refresh).toMatchObject({
        method: 'POST',
        credentials: 'include',
        body: '{}',
      });
      expect(authOf(refresh)).toBeUndefined();
      expect(callsTo(fetchMock, '/a')[0].credentials).toBe('include');
      expect(await coreConfig().tokenStorage.get()).toBe('refresh-1');
    });

    it('ends the session once when the cookie is refused', async () => {
      setAccessToken(null);
      const lost = jest.fn();
      listenSessionLost(lost);
      const fetchMock = serve(() => REFUSED);

      await expect(api('/a')).rejects.toMatchObject({ status: 401 });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(lost).toHaveBeenCalledTimes(1);
    });
  });

  it('gives up on a request that takes too long', async () => {
    jest.useFakeTimers();
    try {
      const lost = jest.fn();
      listenSessionLost(lost);
      globalThis.fetch = jest.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(new DOMException('aborted', 'AbortError')),
            );
          }),
      ) as unknown as typeof fetch;

      const request = api('/slow', { auth: false });
      const outcome = expect(request).rejects.toMatchObject({
        status: 0,
        message: 'O servidor demorou para responder. Tente de novo.',
      });
      await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
      await outcome;
      expect(lost).not.toHaveBeenCalled();
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it('leaves no timer behind after an answer', async () => {
    jest.useFakeTimers();
    try {
      serve(() => ({ status: 200, body: { ok: true } }));
      await api('/x', { auth: false });
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it('words any error for the screen', () => {
    expect(errorMessage(new ApiError(409, 'Já existe.'))).toBe('Já existe.');
    expect(errorMessage(new TypeError('boom'))).toBe(
      'Algo deu errado. Tente de novo.',
    );
  });

  it('keeps the session when the network fails', async () => {
    const lost = jest.fn();
    listenSessionLost(lost);
    globalThis.fetch = jest.fn(async () => {
      throw new TypeError('network');
    }) as unknown as typeof fetch;

    await expect(api('/a')).rejects.toMatchObject({ status: 0 });
    expect(lost).not.toHaveBeenCalled();
    expect(await coreConfig().tokenStorage.get()).toBe('refresh-1');
  });

  it('surfaces the message the API wrote', async () => {
    serve(() => ({
      status: 409,
      body: { message: 'Já existe uma conta com este e-mail.' },
    }));
    await expect(
      api('/auth/register', { method: 'POST', body: {}, auth: false }),
    ).rejects.toEqual(
      new ApiError(409, 'Já existe uma conta com este e-mail.'),
    );
  });

  it('takes the first message of a validation list', async () => {
    serve(() => ({
      status: 400,
      body: { message: ['Informe o nome.', 'outra'] },
    }));
    await expect(api('/x', { auth: false })).rejects.toMatchObject({
      message: 'Informe o nome.',
    });
  });
});
